package handler

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"titip/backend/internal/config"
	"titip/backend/internal/middleware"
	"titip/backend/internal/model"
	"titip/backend/internal/repository"
	"titip/backend/internal/service"
)

type AuthHandler struct {
	svc     *service.AuthService
	cfg     *config.Config
	limiter *middleware.RateLimiter
}

func NewAuthHandler(svc *service.AuthService, cfg *config.Config, limiter *middleware.RateLimiter) *AuthHandler {
	return &AuthHandler{svc: svc, cfg: cfg, limiter: limiter}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req model.LoginRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	ip := middleware.ClientIP(r)
	emailKey := "login:" + strings.ToLower(strings.TrimSpace(req.Email))
	ipKey := "login_ip:" + ip

	if !h.limiter.Allow(ipKey) || !h.limiter.Allow(emailKey) {
		middleware.WriteTooManyRequests(w)
		return
	}

	user, tokens, err := h.svc.Login(r.Context(), req, r.UserAgent(), ip)
	if err != nil {
		if errors.Is(err, service.ErrInvalidCredentials) {
			h.limiter.RecordFailure(ipKey)
			h.limiter.RecordFailure(emailKey)
			writeError(w, http.StatusUnauthorized, err.Error())
			return
		}
		if errors.Is(err, service.ErrInactiveAccount) {
			writeError(w, http.StatusForbidden, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "Terjadi kesalahan pada sistem, silakan coba lagi nanti.")
		return
	}

	h.limiter.Reset(ipKey)
	h.limiter.Reset(emailKey)

	h.setAuthCookies(w, tokens)
	writeData(w, http.StatusOK, map[string]any{"user": user})
}

func (h *AuthHandler) Refresh(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(middleware.RefreshCookieName)
	if err != nil || cookie.Value == "" {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan. Silakan masuk kembali.")
		return
	}

	tokens, err := h.svc.Refresh(r.Context(), cookie.Value, r.UserAgent(), middleware.ClientIP(r))
	if err != nil {
		h.clearAuthCookies(w)
		writeError(w, http.StatusUnauthorized, "Sesi telah berakhir. Silakan masuk kembali.")
		return
	}

	h.setAuthCookies(w, tokens)
	writeData(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(middleware.RefreshCookieName); err == nil && cookie.Value != "" {
		h.svc.Logout(r.Context(), cookie.Value)
	}
	h.clearAuthCookies(w)
	writeData(w, http.StatusOK, map[string]any{"message": "Berhasil keluar."})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	user, err := h.svc.GetMe(r.Context(), authUser.UserID, authUser.CompanyID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			h.clearAuthCookies(w)
			writeError(w, http.StatusUnauthorized, "Akun tidak ditemukan atau tidak aktif.")
			return
		}
		writeError(w, http.StatusInternalServerError, "Terjadi kesalahan pada sistem, silakan coba lagi nanti.")
		return
	}

	writeData(w, http.StatusOK, map[string]any{"user": user})
}

func (h *AuthHandler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	var req model.ForgotPasswordRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	ipKey := "forgot_ip:" + middleware.ClientIP(r)
	if !h.limiter.Allow(ipKey) {
		middleware.WriteTooManyRequests(w)
		return
	}
	h.limiter.RecordFailure(ipKey)

	h.svc.RequestPasswordReset(r.Context(), req.Email)
	writeData(w, http.StatusOK, map[string]any{
		"message": "Jika email terdaftar, instruksi reset kata sandi telah dikirimkan.",
	})
}

func (h *AuthHandler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	var req model.ResetPasswordRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	ipKey := "reset_ip:" + middleware.ClientIP(r)
	if !h.limiter.Allow(ipKey) {
		middleware.WriteTooManyRequests(w)
		return
	}

	if err := h.svc.ResetPassword(r.Context(), req.Token, req.NewPassword); err != nil {
		if errors.Is(err, service.ErrInvalidResetToken) {
			h.limiter.RecordFailure(ipKey)
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "Terjadi kesalahan pada sistem, silakan coba lagi nanti.")
		return
	}

	writeData(w, http.StatusOK, map[string]any{
		"message": "Kata sandi berhasil diperbarui. Silakan masuk dengan kata sandi baru Anda.",
	})
}

func (h *AuthHandler) setAuthCookies(w http.ResponseWriter, tokens *service.AuthTokens) {
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.AccessCookieName,
		Value:    tokens.AccessToken,
		Path:     "/",
		HttpOnly: true,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(h.cfg.AccessTokenTTL.Seconds()),
	})
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.RefreshCookieName,
		Value:    tokens.RefreshToken,
		Path:     "/api/v1/auth",
		HttpOnly: true,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(tokens.RefreshTTL.Seconds()),
	})
	// Cookie CSRF sengaja dapat dibaca oleh JS frontend untuk dikirim ulang di header X-CSRF-Token.
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.CSRFCookieName,
		Value:    tokens.CSRFToken,
		Path:     "/",
		HttpOnly: false,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(tokens.RefreshTTL.Seconds()),
	})
}

func (h *AuthHandler) clearAuthCookies(w http.ResponseWriter) {
	expired := time.Unix(0, 0)
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.AccessCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  expired,
	})
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.RefreshCookieName,
		Value:    "",
		Path:     "/api/v1/auth",
		HttpOnly: true,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  expired,
	})
	http.SetCookie(w, &http.Cookie{
		Name:     middleware.CSRFCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: false,
		Secure:   h.cfg.IsProduction,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  expired,
	})
}
