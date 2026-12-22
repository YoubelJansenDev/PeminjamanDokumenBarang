package middleware

import (
	"net/http"

	"titip/backend/internal/security"
)

// RequireCSRF memverifikasi double-submit token (cookie titip_csrf == header X-CSRF-Token)
// untuk seluruh permintaan yang mengubah data.
func RequireCSRF(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.Method {
		case http.MethodGet, http.MethodHead, http.MethodOptions:
			next.ServeHTTP(w, r)
			return
		}

		cookie, err := r.Cookie(CSRFCookieName)
		if err != nil || cookie.Value == "" {
			writeJSONError(w, http.StatusForbidden, "Token keamanan CSRF tidak ditemukan. Silakan muat ulang halaman.")
			return
		}

		headerToken := r.Header.Get("X-CSRF-Token")
		if !security.VerifyCSRFToken(cookie.Value, headerToken) {
			writeJSONError(w, http.StatusForbidden, "Token keamanan CSRF tidak valid.")
			return
		}

		next.ServeHTTP(w, r)
	})
}
