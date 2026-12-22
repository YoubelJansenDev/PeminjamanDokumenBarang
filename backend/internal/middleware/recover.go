package middleware

import (
	"log/slog"
	"net/http"
)

// Recover menangkap panic agar server tidak crash dan tidak pernah membocorkan stack trace ke client.
func Recover(logger *slog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			defer func() {
				if rec := recover(); rec != nil {
					logger.Error("panic recovered",
						"method", r.Method,
						"path", r.URL.Path,
					)
					writeJSONError(w, http.StatusInternalServerError, "Terjadi kesalahan pada sistem, silakan coba lagi nanti.")
				}
			}()
			next.ServeHTTP(w, r)
		})
	}
}
