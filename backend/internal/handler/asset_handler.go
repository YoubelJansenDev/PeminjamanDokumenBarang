package handler

import (
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"

	"titip/backend/internal/middleware"
	"titip/backend/internal/model"
	"titip/backend/internal/repository"
	"titip/backend/internal/service"
)

type AssetHandler struct {
	svc *service.AssetService
}

func NewAssetHandler(svc *service.AssetService) *AssetHandler {
	return &AssetHandler{svc: svc}
}

func (h *AssetHandler) List(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	page, limit := parsePagination(r)
	assetType := r.URL.Query().Get("type")
	if assetType != "" && assetType != "document" && assetType != "item" {
		writeError(w, http.StatusBadRequest, "Parameter type harus 'document' atau 'item'.")
		return
	}

	includeAll := authUser.Role == "admin" && r.URL.Query().Get("include_inactive") == "true"

	items, meta, err := h.svc.List(r.Context(), repository.AssetFilter{
		CompanyID:  authUser.CompanyID,
		AssetType:  assetType,
		Search:     r.URL.Query().Get("search"),
		IncludeAll: includeAll,
		Page:       page,
		Limit:      limit,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat daftar aset inventaris.")
		return
	}

	writePaginated(w, items, meta)
}

func (h *AssetHandler) InventorySummary(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	summary, err := h.svc.GetInventorySummary(r.Context(), authUser.CompanyID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat ringkasan ketersediaan.")
		return
	}

	writeData(w, http.StatusOK, summary)
}

func (h *AssetHandler) Create(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	var req model.CreateAssetRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	created, err := h.svc.Create(r.Context(), authUser.CompanyID, authUser.UserID, middleware.ClientIP(r), req)
	if err != nil {
		if errors.Is(err, repository.ErrConflict) {
			writeError(w, http.StatusConflict, "Kode aset sudah digunakan di perusahaan Anda.")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal menambahkan aset baru.")
		return
	}

	writeData(w, http.StatusCreated, created)
}

func (h *AssetHandler) Update(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	assetID := chi.URLParam(r, "id")
	var req model.UpdateAssetRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	updated, err := h.svc.Update(r.Context(), authUser.CompanyID, assetID, authUser.UserID, middleware.ClientIP(r), req)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "Aset tidak ditemukan.")
			return
		}
		if errors.Is(err, repository.ErrInvalidStock) {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal memperbarui data aset.")
		return
	}

	writeData(w, http.StatusOK, updated)
}
