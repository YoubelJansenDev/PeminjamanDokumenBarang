package handler

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"

	"github.com/go-playground/validator/v10"
)

var validate = validator.New()

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeData(w http.ResponseWriter, status int, data any) {
	writeJSON(w, status, map[string]any{"data": data})
}

func writePaginated(w http.ResponseWriter, data any, meta any) {
	writeJSON(w, http.StatusOK, map[string]any{
		"data": data,
		"meta": meta,
	})
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]any{"error": message})
}

func writeValidationError(w http.ResponseWriter, err error) {
	fields := make(map[string]string)
	var ve validator.ValidationErrors
	if errors.As(err, &ve) {
		for _, fe := range ve {
			field := strings.ToLower(fe.Field())
			fields[field] = friendlyValidationMessage(fe)
		}
	}
	writeJSON(w, http.StatusBadRequest, map[string]any{
		"error":  "Data yang dikirim belum valid. Periksa kembali isian Anda.",
		"fields": fields,
	})
}

func friendlyValidationMessage(fe validator.FieldError) string {
	switch fe.Tag() {
	case "required":
		return "Kolom ini wajib diisi."
	case "email":
		return "Format email tidak valid."
	case "min":
		return "Nilai atau panjang teks terlalu pendek."
	case "max":
		return "Nilai atau panjang teks melebihi batas."
	case "uuid4", "uuid":
		return "Format pengenal tidak valid."
	case "datetime":
		return "Format tanggal harus YYYY-MM-DD."
	case "oneof":
		return "Pilihan tidak valid."
	default:
		return "Isian tidak valid."
	}
}

func decodeAndValidate(w http.ResponseWriter, r *http.Request, dst any) bool {
	// Batasi ukuran body JSON (maks 1 MB) untuk mencegah payload abuse.
	limited := io.LimitReader(r.Body, 1<<20)
	dec := json.NewDecoder(limited)
	dec.DisallowUnknownFields()

	if err := dec.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "Format permintaan JSON tidak valid.")
		return false
	}

	if err := validate.Struct(dst); err != nil {
		writeValidationError(w, err)
		return false
	}
	return true
}

func parsePagination(r *http.Request) (page, limit int) {
	page = 1
	limit = 20
	if p := r.URL.Query().Get("page"); p != "" {
		if parsed, err := strconv.Atoi(p); err == nil && parsed > 0 {
			page = parsed
		}
	}
	if l := r.URL.Query().Get("limit"); l != "" {
		if parsed, err := strconv.Atoi(l); err == nil && parsed > 0 && parsed <= 50 {
			limit = parsed
		}
	}
	return page, limit
}
