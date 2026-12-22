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

type LoanHandler struct {
	svc *service.LoanService
}

func NewLoanHandler(svc *service.LoanService) *LoanHandler {
	return &LoanHandler{svc: svc}
}

func (h *LoanHandler) DashboardSummary(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	summary, err := h.svc.GetDashboardSummary(r.Context(), authUser.CompanyID, authUser.UserID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat ringkasan beranda.")
		return
	}

	writeData(w, http.StatusOK, summary)
}

func (h *LoanHandler) ListMine(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	page, limit := parsePagination(r)
	assetType := r.URL.Query().Get("asset_type")
	status := r.URL.Query().Get("status")
	if !isValidAssetTypeFilter(assetType) || !isValidStatusFilter(status) {
		writeError(w, http.StatusBadRequest, "Filter jenis aset atau status tidak valid.")
		return
	}

	items, meta, err := h.svc.List(r.Context(), repository.LoanFilter{
		CompanyID: authUser.CompanyID,
		UserID:    authUser.UserID, // Anti-IDOR: hanya data milik sendiri
		AssetType: assetType,
		Status:    status,
		Search:    r.URL.Query().Get("search"),
		Page:      page,
		Limit:     limit,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat riwayat peminjaman.")
		return
	}

	writePaginated(w, items, meta)
}

func (h *LoanHandler) GetMine(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	item, err := h.svc.GetByID(r.Context(), authUser.CompanyID, loanID, authUser.UserID)
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "Pengajuan peminjaman tidak ditemukan.")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal memuat detail pengajuan.")
		return
	}

	writeData(w, http.StatusOK, item)
}

func (h *LoanHandler) Create(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	var req model.CreateLoanRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	created, err := h.svc.Create(r.Context(), authUser.CompanyID, authUser.UserID, middleware.ClientIP(r), req)
	if err != nil {
		switch {
		case errors.Is(err, service.ErrInvalidDateRange):
			writeError(w, http.StatusBadRequest, err.Error())
		case errors.Is(err, repository.ErrNotFound):
			writeError(w, http.StatusNotFound, "Aset yang dipilih tidak ditemukan atau tidak aktif.")
		case errors.Is(err, repository.ErrInsufficientStock):
			writeError(w, http.StatusConflict, "Jumlah yang diminta melebihi stok tersedia saat ini.")
		default:
			writeError(w, http.StatusInternalServerError, "Gagal membuat pengajuan peminjaman.")
		}
		return
	}

	writeData(w, http.StatusCreated, created)
}

func (h *LoanHandler) Cancel(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	updated, err := h.svc.Cancel(r.Context(), authUser.CompanyID, loanID, authUser.UserID, middleware.ClientIP(r))
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrNotFound):
			writeError(w, http.StatusNotFound, "Pengajuan tidak ditemukan.")
		case errors.Is(err, repository.ErrInvalidTransition):
			writeError(w, http.StatusConflict, "Hanya pengajuan berstatus Menunggu yang dapat dibatalkan.")
		default:
			writeError(w, http.StatusInternalServerError, "Gagal membatalkan pengajuan.")
		}
		return
	}

	writeData(w, http.StatusOK, updated)
}

// Admin handlers

func (h *LoanHandler) AdminList(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	page, limit := parsePagination(r)
	assetType := r.URL.Query().Get("asset_type")
	status := r.URL.Query().Get("status")
	if !isValidAssetTypeFilter(assetType) || !isValidStatusFilter(status) {
		writeError(w, http.StatusBadRequest, "Filter jenis aset atau status tidak valid.")
		return
	}

	items, meta, err := h.svc.List(r.Context(), repository.LoanFilter{
		CompanyID: authUser.CompanyID,
		AssetType: assetType,
		Status:    status,
		Search:    r.URL.Query().Get("search"),
		Page:      page,
		Limit:     limit,
	})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "Gagal memuat daftar permintaan peminjaman.")
		return
	}

	writePaginated(w, items, meta)
}

func (h *LoanHandler) AdminGet(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	item, err := h.svc.GetByID(r.Context(), authUser.CompanyID, loanID, "")
	if err != nil {
		if errors.Is(err, repository.ErrNotFound) {
			writeError(w, http.StatusNotFound, "Pengajuan tidak ditemukan.")
			return
		}
		writeError(w, http.StatusInternalServerError, "Gagal memuat detail pengajuan.")
		return
	}

	writeData(w, http.StatusOK, item)
}

func (h *LoanHandler) Approve(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	updated, err := h.svc.Approve(r.Context(), authUser.CompanyID, loanID, authUser.UserID, middleware.ClientIP(r))
	if err != nil {
		h.writeLoanMutationError(w, err, "Gagal menyetujui pengajuan.")
		return
	}

	writeData(w, http.StatusOK, updated)
}

func (h *LoanHandler) Reject(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	var req model.RejectLoanRequest
	if !decodeAndValidate(w, r, &req) {
		return
	}

	loanID := chi.URLParam(r, "id")
	updated, err := h.svc.Reject(r.Context(), authUser.CompanyID, loanID, authUser.UserID, req.RejectionReason, middleware.ClientIP(r))
	if err != nil {
		if errors.Is(err, service.ErrRejectionReasonReq) {
			writeError(w, http.StatusBadRequest, err.Error())
			return
		}
		h.writeLoanMutationError(w, err, "Gagal menolak pengajuan.")
		return
	}

	writeData(w, http.StatusOK, updated)
}

func (h *LoanHandler) Handover(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	updated, err := h.svc.Handover(r.Context(), authUser.CompanyID, loanID, authUser.UserID, middleware.ClientIP(r))
	if err != nil {
		h.writeLoanMutationError(w, err, "Gagal menandai serah terima.")
		return
	}

	writeData(w, http.StatusOK, updated)
}

func (h *LoanHandler) Return(w http.ResponseWriter, r *http.Request) {
	authUser, ok := middleware.GetAuthUser(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "Sesi tidak ditemukan.")
		return
	}

	loanID := chi.URLParam(r, "id")
	updated, err := h.svc.Return(r.Context(), authUser.CompanyID, loanID, authUser.UserID, middleware.ClientIP(r))
	if err != nil {
		h.writeLoanMutationError(w, err, "Gagal menandai pengembalian.")
		return
	}

	writeData(w, http.StatusOK, updated)
}

func (h *LoanHandler) writeLoanMutationError(w http.ResponseWriter, err error, fallback string) {
	switch {
	case errors.Is(err, repository.ErrNotFound):
		writeError(w, http.StatusNotFound, "Pengajuan tidak ditemukan.")
	case errors.Is(err, repository.ErrInvalidTransition):
		writeError(w, http.StatusConflict, err.Error())
	case errors.Is(err, repository.ErrInsufficientStock):
		writeError(w, http.StatusConflict, "Stok tersedia tidak mencukupi untuk menyetujui permintaan ini.")
	default:
		writeError(w, http.StatusInternalServerError, fallback)
	}
}

func isValidAssetTypeFilter(v string) bool {
	return v == "" || v == "document" || v == "item"
}

func isValidStatusFilter(v string) bool {
	switch v {
	case "", "pending", "approved", "borrowed", "completed", "rejected", "cancelled":
		return true
	default:
		return false
	}
}
