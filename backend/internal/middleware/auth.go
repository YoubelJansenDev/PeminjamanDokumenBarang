package middleware

import (
	"context"
	"encoding/json"
	"net/http"

	"titip/backend/internal/security"
)

const (
	AccessCookieName  = "titip_access"
	RefreshCookieName = "titip_refresh"
	CSRFCookieName    = "titip_csrf"
)

type contextKey string

const authUserKey contextKey = "auth_user"

type AuthUser struct {
	UserID    string
	CompanyID string
	Role      string
}

func GetAuthUser(ctx context.Context) (AuthUser, bool) {
	user, ok := ctx.Value(authUserKey).(AuthUser)
	return user, ok
}

func RequireAuth(jwtSecret string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			cookie, err := r.Cookie(AccessCookieName)
			if err != nil || cookie.Value == "" {
				writeJSONError(w, http.StatusUnauthorized, "Sesi tidak ditemukan. Silakan masuk kembali.")
				return
			}

			claims, err := security.ParseAccessToken(cookie.Value, jwtSecret)
			if err != nil {
				writeJSONError(w, http.StatusUnauthorized, "Sesi tidak valid atau telah berakhir. Silakan masuk kembali.")
				return
			}

			ctx := context.WithValue(r.Context(), authUserKey, AuthUser{
				UserID:    claims.Subject,
				CompanyID: claims.CompanyID,
				Role:      claims.Role,
			})
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func RequireRole(allowedRoles ...string) func(http.Handler) http.Handler {
	allowed := make(map[string]struct{}, len(allowedRoles))
	for _, role := range allowedRoles {
		allowed[role] = struct{}{}
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			user, ok := GetAuthUser(r.Context())
			if !ok {
				writeJSONError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
				return
			}
			if _, permitted := allowed[user.Role]; !permitted {
				writeJSONError(w, http.StatusForbidden, "Anda tidak memiliki izin untuk mengakses sumber daya ini.")
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

func writeJSONError(w http.ResponseWriter, status int, message string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"error": message,
	})
}
