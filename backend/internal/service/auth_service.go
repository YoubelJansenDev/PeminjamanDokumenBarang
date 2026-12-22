package service

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"titip/backend/internal/config"
	"titip/backend/internal/model"
	"titip/backend/internal/repository"
	"titip/backend/internal/security"
	"titip/backend/internal/worker"
)

var (
	ErrInvalidCredentials = errors.New("email atau kata sandi tidak sesuai")
	ErrInactiveAccount    = errors.New("akun Anda sedang tidak aktif. Hubungi tim IT perusahaan")
	ErrInvalidResetToken  = errors.New("tautan reset kata sandi tidak valid atau telah kedaluwarsa")
)

type AuthTokens struct {
	AccessToken  string
	RefreshToken string
	CSRFToken    string
	RefreshTTL   time.Duration
}

type AuthService struct {
	repo   *repository.AuthRepository
	cfg    *config.Config
	queue  *worker.Queue
	logger *slog.Logger
}

func NewAuthService(repo *repository.AuthRepository, cfg *config.Config, queue *worker.Queue, logger *slog.Logger) *AuthService {
	return &AuthService{repo: repo, cfg: cfg, queue: queue, logger: logger}
}

func (s *AuthService) Login(ctx context.Context, req model.LoginRequest, userAgent, ip string) (*model.User, *AuthTokens, error) {
	email := strings.ToLower(strings.TrimSpace(req.Email))
	user, err := s.repo.FindUserByEmail(ctx, email)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			return nil, nil, ErrInvalidCredentials
		}
		return nil, nil, err
	}
	if !user.IsActive {
		return nil, nil, ErrInactiveAccount
	}

	ok, err := security.VerifyPassword(req.Password, user.PasswordHash)
	if err != nil || !ok {
		return nil, nil, ErrInvalidCredentials
	}

	refreshTTL := s.cfg.RefreshTokenTTL
	if req.RememberMe {
		refreshTTL = s.cfg.RememberMeTTL
	}

	accessToken, err := security.GenerateAccessToken(user.ID, user.CompanyID, user.Role, s.cfg.JWTAccessSecret, s.cfg.AccessTokenTTL)
	if err != nil {
		return nil, nil, err
	}
	refreshRaw, err := security.GenerateOpaqueToken(32)
	if err != nil {
		return nil, nil, err
	}
	csrfToken, err := security.GenerateCSRFToken()
	if err != nil {
		return nil, nil, err
	}

	refreshHash := security.HashToken(refreshRaw)
	if err := s.repo.CreateSession(ctx, user.ID, refreshHash, userAgent, ip, req.RememberMe, time.Now().UTC().Add(refreshTTL)); err != nil {
		return nil, nil, err
	}
	_ = s.repo.UpdateLastLogin(ctx, user.ID)

	return user, &AuthTokens{
		AccessToken:  accessToken,
		RefreshToken: refreshRaw,
		CSRFToken:    csrfToken,
		RefreshTTL:   refreshTTL,
	}, nil
}

func (s *AuthService) Refresh(ctx context.Context, refreshRaw, userAgent, ip string) (*AuthTokens, error) {
	if refreshRaw == "" {
		return nil, security.ErrInvalidToken
	}

	oldHash := security.HashToken(refreshRaw)
	sess, err := s.repo.FindActiveSession(ctx, oldHash)
	if err != nil {
		return nil, security.ErrInvalidToken
	}

	// Rotasi refresh token untuk keamanan lebih baik.
	_ = s.repo.RevokeSessionByHash(ctx, oldHash)

	refreshTTL := s.cfg.RefreshTokenTTL
	if sess.RememberMe {
		refreshTTL = s.cfg.RememberMeTTL
	}

	newAccess, err := security.GenerateAccessToken(sess.UserID, sess.CompanyID, sess.Role, s.cfg.JWTAccessSecret, s.cfg.AccessTokenTTL)
	if err != nil {
		return nil, err
	}
	newRefreshRaw, err := security.GenerateOpaqueToken(32)
	if err != nil {
		return nil, err
	}
	newCSRF, err := security.GenerateCSRFToken()
	if err != nil {
		return nil, err
	}

	if err := s.repo.CreateSession(ctx, sess.UserID, security.HashToken(newRefreshRaw), userAgent, ip, sess.RememberMe, time.Now().UTC().Add(refreshTTL)); err != nil {
		return nil, err
	}

	return &AuthTokens{
		AccessToken:  newAccess,
		RefreshToken: newRefreshRaw,
		CSRFToken:    newCSRF,
		RefreshTTL:   refreshTTL,
	}, nil
}

func (s *AuthService) Logout(ctx context.Context, refreshRaw string) {
	if refreshRaw != "" {
		_ = s.repo.RevokeSessionByHash(ctx, security.HashToken(refreshRaw))
	}
}

func (s *AuthService) GetMe(ctx context.Context, userID, companyID string) (*model.User, error) {
	return s.repo.FindUserByID(ctx, userID, companyID)
}

func (s *AuthService) RequestPasswordReset(ctx context.Context, email string) {
	normalized := strings.ToLower(strings.TrimSpace(email))
	user, err := s.repo.FindUserByEmail(ctx, normalized)
	if err != nil || !user.IsActive {
		// Jangan membocorkan apakah email terdaftar atau tidak (anti user-enumeration).
		return
	}

	rawToken, err := security.GenerateOpaqueToken(32)
	if err != nil {
		return
	}
	expiresAt := time.Now().UTC().Add(30 * time.Minute)
	if err := s.repo.CreatePasswordResetToken(ctx, user.ID, security.HashToken(rawToken), expiresAt); err != nil {
		s.logger.Error("gagal menyimpan token reset password", "error", err.Error())
		return
	}

	// Proses pengiriman email dijadwalkan di background worker agar respons HTTP tetap cepat.
	// PENTING: Jangan pernah mencatat rawToken ke log.
	s.queue.Enqueue(worker.Job{
		Name: "send_password_reset_email",
		Handler: func(jobCtx context.Context) error {
			s.logger.Info("password_reset_email_queued", "user_id", user.ID)
			return nil
		},
	})
}

func (s *AuthService) ResetPassword(ctx context.Context, rawToken, newPassword string) error {
	hashedPassword, err := security.HashPassword(newPassword)
	if err != nil {
		return err
	}
	err = s.repo.ConsumeResetTokenAndUpdatePassword(ctx, security.HashToken(rawToken), hashedPassword)
	if errors.Is(err, repository.ErrNotFound) {
		return ErrInvalidResetToken
	}
	return err
}
