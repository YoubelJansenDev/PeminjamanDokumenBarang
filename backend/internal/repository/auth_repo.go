package repository

import (
	"context"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"titip/backend/internal/model"
)

var (
	ErrNotFound = errors.New("data tidak ditemukan")
	ErrConflict = errors.New("data sudah ada atau terjadi konflik")
)

type AuthRepository struct {
	pool *pgxpool.Pool
}

func NewAuthRepository(pool *pgxpool.Pool) *AuthRepository {
	return &AuthRepository{pool: pool}
}

func (r *AuthRepository) FindUserByEmail(ctx context.Context, email string) (*model.User, error) {
	const q = `
		SELECT u.id, u.company_id, c.name, u.full_name, u.email, u.password_hash,
		       u.role::text, u.department, u.is_active, u.last_login_at, u.created_at
		FROM users u
		JOIN companies c ON c.id = u.company_id
		WHERE LOWER(u.email) = LOWER($1) AND c.is_active = TRUE
		LIMIT 1
	`
	var u model.User
	err := r.pool.QueryRow(ctx, q, email).Scan(
		&u.ID, &u.CompanyID, &u.CompanyName, &u.FullName, &u.Email, &u.PasswordHash,
		&u.Role, &u.Department, &u.IsActive, &u.LastLoginAt, &u.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *AuthRepository) FindUserByID(ctx context.Context, userID, companyID string) (*model.User, error) {
	const q = `
		SELECT u.id, u.company_id, c.name, u.full_name, u.email,
		       u.role::text, u.department, u.is_active, u.last_login_at, u.created_at
		FROM users u
		JOIN companies c ON c.id = u.company_id
		WHERE u.id = $1 AND u.company_id = $2 AND u.is_active = TRUE AND c.is_active = TRUE
		LIMIT 1
	`
	var u model.User
	err := r.pool.QueryRow(ctx, q, userID, companyID).Scan(
		&u.ID, &u.CompanyID, &u.CompanyName, &u.FullName, &u.Email,
		&u.Role, &u.Department, &u.IsActive, &u.LastLoginAt, &u.CreatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *AuthRepository) UpdateLastLogin(ctx context.Context, userID string) error {
	const q = `UPDATE users SET last_login_at = NOW() WHERE id = $1`
	_, err := r.pool.Exec(ctx, q, userID)
	return err
}

type SessionRecord struct {
	ID         string
	UserID     string
	CompanyID  string
	Role       string
	RememberMe bool
	ExpiresAt  time.Time
}

func (r *AuthRepository) CreateSession(ctx context.Context, userID, tokenHash, userAgent, ip string, rememberMe bool, expiresAt time.Time) error {
	const q = `
		INSERT INTO user_sessions (user_id, refresh_token_hash, user_agent, ip_address, remember_me, expires_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`
	if len(userAgent) > 250 {
		userAgent = userAgent[:250]
	}
	_, err := r.pool.Exec(ctx, q, userID, tokenHash, userAgent, ip, rememberMe, expiresAt)
	return err
}

func (r *AuthRepository) FindActiveSession(ctx context.Context, tokenHash string) (*SessionRecord, error) {
	const q = `
		SELECT s.id, s.user_id, u.company_id, u.role::text, s.remember_me, s.expires_at
		FROM user_sessions s
		JOIN users u ON u.id = s.user_id
		JOIN companies c ON c.id = u.company_id
		WHERE s.refresh_token_hash = $1
		  AND s.revoked_at IS NULL
		  AND s.expires_at > NOW()
		  AND u.is_active = TRUE
		  AND c.is_active = TRUE
		LIMIT 1
	`
	var rec SessionRecord
	err := r.pool.QueryRow(ctx, q, tokenHash).Scan(
		&rec.ID, &rec.UserID, &rec.CompanyID, &rec.Role, &rec.RememberMe, &rec.ExpiresAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &rec, nil
}

func (r *AuthRepository) RevokeSessionByHash(ctx context.Context, tokenHash string) error {
	const q = `UPDATE user_sessions SET revoked_at = NOW() WHERE refresh_token_hash = $1 AND revoked_at IS NULL`
	_, err := r.pool.Exec(ctx, q, tokenHash)
	return err
}

func (r *AuthRepository) RevokeAllUserSessions(ctx context.Context, userID string) error {
	const q = `UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`
	_, err := r.pool.Exec(ctx, q, userID)
	return err
}

func (r *AuthRepository) CreatePasswordResetToken(ctx context.Context, userID, tokenHash string, expiresAt time.Time) error {
	const q = `
		INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
		VALUES ($1, $2, $3)
	`
	_, err := r.pool.Exec(ctx, q, userID, tokenHash, expiresAt)
	return err
}

func (r *AuthRepository) ConsumeResetTokenAndUpdatePassword(ctx context.Context, tokenHash, newPasswordHash string) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var tokenID, userID string
	const findQ = `
		SELECT id, user_id
		FROM password_reset_tokens
		WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()
		FOR UPDATE
	`
	err = tx.QueryRow(ctx, findQ, tokenHash).Scan(&tokenID, &userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return ErrNotFound
	}
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, tokenID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE users SET password_hash = $1 WHERE id = $2`, newPasswordHash, userID); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, userID); err != nil {
		return err
	}

	return tx.Commit(ctx)
}
