package security

import (
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"net/http"
)

const MaxUploadBytes = 2 * 1024 * 1024 // 2 MB

var allowedImageMIMEs = map[string]string{
	"image/jpeg": ".jpg",
	"image/png":  ".png",
	"image/webp": ".webp",
}

var (
	ErrFileTooLarge = errors.New("ukuran file melebihi batas maksimal 2 MB")
	ErrInvalidFile  = errors.New("tipe file tidak diizinkan")
)

// ValidateImageUpload memvalidasi ukuran file dan magic bytes (bukan ekstensi/header MIME dari browser).
func ValidateImageUpload(r io.Reader) ([]byte, string, error) {
	limited := io.LimitReader(r, MaxUploadBytes+1)
	data, err := io.ReadAll(limited)
	if err != nil {
		return nil, "", ErrInvalidFile
	}
	if len(data) > MaxUploadBytes {
		return nil, "", ErrFileTooLarge
	}
	if len(data) == 0 {
		return nil, "", ErrInvalidFile
	}

	detected := http.DetectContentType(data)
	ext, ok := allowedImageMIMEs[detected]
	if !ok {
		return nil, "", ErrInvalidFile
	}

	return data, ext, nil
}

// GenerateRandomFilename menghasilkan nama file acak agar tidak bisa ditebak atau menimpa file lain.
func GenerateRandomFilename(ext string) (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b) + ext, nil
}
