package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"

	"titip/backend/internal/config"
	"titip/backend/internal/database"
	"titip/backend/internal/handler"
	"titip/backend/internal/middleware"
	"titip/backend/internal/repository"
	"titip/backend/internal/service"
	"titip/backend/internal/worker"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))

	cfg, err := config.Load()
	if err != nil {
		logger.Error("konfigurasi tidak valid", "error", err.Error())
		os.Exit(1)
	}

	rootCtx, stopSignals := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stopSignals()

	pool, err := database.NewPool(rootCtx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("gagal inisialisasi database", "error", err.Error())
		os.Exit(1)
	}
	defer pool.Close()

	bgQueue := worker.NewQueue(128, logger)
	bgQueue.Start(rootCtx, 2)
	defer bgQueue.Close()

	// Repositories
	authRepo := repository.NewAuthRepository(pool)
	assetRepo := repository.NewAssetRepository(pool)
	loanRepo := repository.NewLoanRepository(pool)

	// Services
	authSvc := service.NewAuthService(authRepo, cfg, bgQueue, logger)
	assetSvc := service.NewAssetService(assetRepo)
	loanSvc := service.NewLoanService(loanRepo, bgQueue, logger)

	// Rate limiter: maksimal 5 percobaan gagal per menit
	authLimiter := middleware.NewRateLimiter(5, time.Minute)

	// Handlers
	authHandler := handler.NewAuthHandler(authSvc, cfg, authLimiter)
	assetHandler := handler.NewAssetHandler(assetSvc)
	loanHandler := handler.NewLoanHandler(loanSvc)

	r := chi.NewRouter()
	r.Use(middleware.Recover(logger))
	r.Use(middleware.SafeLogger(logger))
	r.Use(middleware.SecurityHeaders(cfg.IsProduction))
	r.Use(middleware.CORS(cfg.FrontendURL))

	r.Route("/api/v1", func(api chi.Router) {
		api.Get("/health", func(w http.ResponseWriter, r *http.Request) {
			ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
			defer cancel()
			if err := pool.Ping(ctx); err != nil {
				w.Header().Set("Content-Type", "application/json; charset=utf-8")
				w.WriteHeader(http.StatusServiceUnavailable)
				_ = json.NewEncoder(w).Encode(map[string]any{"status": "unhealthy"})
				return
			}
			w.Header().Set("Content-Type", "application/json; charset=utf-8")
			w.WriteHeader(http.StatusOK)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"status":  "ok",
				"service": "titip-api",
			})
		})

		// Auth public endpoints (rate-limited)
		api.Route("/auth", func(auth chi.Router) {
			auth.Post("/login", authHandler.Login)
			auth.Post("/refresh", authHandler.Refresh)
			auth.Post("/logout", authHandler.Logout)
			auth.Post("/forgot-password", authHandler.ForgotPassword)
			auth.Post("/reset-password", authHandler.ResetPassword)

			auth.With(middleware.RequireAuth(cfg.JWTAccessSecret)).Get("/me", authHandler.Me)
		})

		// Authenticated routes (require JWT cookie + CSRF on mutations)
		api.Group(func(protected chi.Router) {
			protected.Use(middleware.RequireAuth(cfg.JWTAccessSecret))
			protected.Use(middleware.RequireCSRF)

			protected.Get("/assets", assetHandler.List)

			// Employee routes
			protected.Group(func(emp chi.Router) {
				emp.Use(middleware.RequireRole("employee"))
				emp.Get("/dashboard/summary", loanHandler.DashboardSummary)
				emp.Get("/loans", loanHandler.ListMine)
				emp.Get("/loans/{id}", loanHandler.GetMine)
				emp.Post("/loans", loanHandler.Create)
				emp.Patch("/loans/{id}/cancel", loanHandler.Cancel)
			})

			// Admin routes
			protected.Group(func(adm chi.Router) {
				adm.Use(middleware.RequireRole("admin"))
				adm.Get("/admin/loans", loanHandler.AdminList)
				adm.Get("/admin/loans/{id}", loanHandler.AdminGet)
				adm.Patch("/admin/loans/{id}/approve", loanHandler.Approve)
				adm.Patch("/admin/loans/{id}/reject", loanHandler.Reject)
				adm.Patch("/admin/loans/{id}/handover", loanHandler.Handover)
				adm.Patch("/admin/loans/{id}/return", loanHandler.Return)
				adm.Get("/admin/inventory/summary", assetHandler.InventorySummary)
				adm.Post("/admin/assets", assetHandler.Create)
				adm.Patch("/admin/assets/{id}", assetHandler.Update)
			})
		})
	})

	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      r,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		logger.Info("titip-api server started", "port", cfg.Port, "env", cfg.AppEnv)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server error", "error", err.Error())
			os.Exit(1)
		}
	}()

	<-rootCtx.Done()
	logger.Info("shutting down server...")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
	logger.Info("server stopped cleanly")
}
