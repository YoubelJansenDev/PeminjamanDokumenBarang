package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/joho/godotenv"
)

type Config struct {
	AppEnv                string
	Port                  string
	DatabaseURL           string
	FrontendURL           string
	JWTAccessSecret       string
	JWTRefreshSecret      string
	AccessTokenTTL        time.Duration
	RefreshTokenTTL       time.Duration
	RememberMeTTL         time.Duration
	IsProduction          bool
}

func Load() (*Config, error) {
	// Load .env if present (in production env vars are injected directly).
	_ = godotenv.Load(".env")

	appEnv := strings.ToLower(strings.TrimSpace(getEnv("APP_ENV", "development")))
	port := getEnv("PORT", "8080")
	dbURL := strings.TrimSpace(os.Getenv("DATABASE_URL"))
	frontendURL := strings.TrimRight(strings.TrimSpace(getEnv("FRONTEND_URL", "http://localhost:3000")), "/")
	accessSecret := strings.TrimSpace(os.Getenv("JWT_ACCESS_SECRET"))
	refreshSecret := strings.TrimSpace(os.Getenv("JWT_REFRESH_SECRET"))

	if dbURL == "" {
		return nil, fmt.Errorf("DATABASE_URL wajib diisi")
	}
	if len(accessSecret) < 32 {
		return nil, fmt.Errorf("JWT_ACCESS_SECRET minimal 32 karakter")
	}
	if len(refreshSecret) < 32 {
		return nil, fmt.Errorf("JWT_REFRESH_SECRET minimal 32 karakter")
	}

	accessTTLMin := getEnvInt("ACCESS_TOKEN_TTL_MINUTES", 15)
	refreshTTLHours := getEnvInt("REFRESH_TOKEN_TTL_HOURS", 24)
	rememberTTLHours := getEnvInt("REMEMBER_ME_TTL_HOURS", 168)

	return &Config{
		AppEnv:           appEnv,
		Port:             port,
		DatabaseURL:      dbURL,
		FrontendURL:      frontendURL,
		JWTAccessSecret:  accessSecret,
		JWTRefreshSecret: refreshSecret,
		AccessTokenTTL:   time.Duration(accessTTLMin) * time.Minute,
		RefreshTokenTTL:  time.Duration(refreshTTLHours) * time.Hour,
		RememberMeTTL:    time.Duration(rememberTTLHours) * time.Hour,
		IsProduction:     appEnv == "production",
	}, nil
}

func getEnv(key, fallback string) string {
	if v, ok := os.LookupEnv(key); ok && strings.TrimSpace(v) != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	v, ok := os.LookupEnv(key)
	if !ok || strings.TrimSpace(v) == "" {
		return fallback
	}
	parsed, err := strconv.Atoi(strings.TrimSpace(v))
	if err != nil || parsed <= 0 {
		return fallback
	}
	return parsed
}
