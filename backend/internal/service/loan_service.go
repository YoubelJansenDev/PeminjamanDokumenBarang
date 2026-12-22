package service

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"titip/backend/internal/model"
	"titip/backend/internal/repository"
	"titip/backend/internal/worker"
)

var (
	ErrInvalidDateRange    = errors.New("tanggal kembali harus sama dengan atau setelah tanggal pinjam")
	ErrRejectionReasonReq  = errors.New("alasan penolakan wajib diisi minimal 5 karakter")
)

type LoanService struct {
	repo   *repository.LoanRepository
	queue  *worker.Queue
	logger *slog.Logger
}

func NewLoanService(repo *repository.LoanRepository, queue *worker.Queue, logger *slog.Logger) *LoanService {
	return &LoanService{repo: repo, queue: queue, logger: logger}
}

func ValidateLoanDates(borrowDate, returnDate string) error {
	b, err := time.Parse("2006-01-02", borrowDate)
	if err != nil {
		return errors.New("format tanggal pinjam tidak valid")
	}
	ret, err := time.Parse("2006-01-02", returnDate)
	if err != nil {
		return errors.New("format tanggal kembali tidak valid")
	}
	if ret.Before(b) {
		return ErrInvalidDateRange
	}
	return nil
}

func ValidateRejectionReason(reason string) error {
	if len(strings.TrimSpace(reason)) < 5 {
		return ErrRejectionReasonReq
	}
	return nil
}

func (s *LoanService) GetDashboardSummary(ctx context.Context, companyID, userID string) (*model.DashboardSummary, error) {
	return s.repo.GetDashboardSummary(ctx, companyID, userID)
}

func (s *LoanService) List(ctx context.Context, f repository.LoanFilter) ([]model.LoanRequest, model.PaginationMeta, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.Limit < 1 || f.Limit > 50 {
		f.Limit = 20
	}

	items, total, err := s.repo.List(ctx, f)
	if err != nil {
		return nil, model.PaginationMeta{}, err
	}

	totalPages := (total + f.Limit - 1) / f.Limit
	if totalPages == 0 {
		totalPages = 1
	}
	return items, model.PaginationMeta{
		Page:       f.Page,
		Limit:      f.Limit,
		TotalItems: total,
		TotalPages: totalPages,
	}, nil
}

func (s *LoanService) GetByID(ctx context.Context, companyID, loanID, userID string) (*model.LoanRequest, error) {
	return s.repo.GetByID(ctx, companyID, loanID, userID)
}

func (s *LoanService) Create(ctx context.Context, companyID, userID, ip string, req model.CreateLoanRequest) (*model.LoanRequest, error) {
	if err := ValidateLoanDates(req.BorrowDate, req.ReturnDate); err != nil {
		return nil, err
	}
	created, err := s.repo.Create(ctx, companyID, userID, ip, req)
	if err != nil {
		return nil, err
	}
	s.enqueueNotification("loan_created", created.ID, created.Status)
	return created, nil
}

func (s *LoanService) Cancel(ctx context.Context, companyID, loanID, userID, ip string) (*model.LoanRequest, error) {
	return s.repo.CancelByEmployee(ctx, companyID, loanID, userID, ip)
}

func (s *LoanService) Approve(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	updated, err := s.repo.Approve(ctx, companyID, loanID, adminID, ip)
	if err != nil {
		return nil, err
	}
	s.enqueueNotification("loan_approved", updated.ID, updated.Status)
	return updated, nil
}

func (s *LoanService) Reject(ctx context.Context, companyID, loanID, adminID, reason, ip string) (*model.LoanRequest, error) {
	if err := ValidateRejectionReason(reason); err != nil {
		return nil, err
	}
	updated, err := s.repo.Reject(ctx, companyID, loanID, adminID, reason, ip)
	if err != nil {
		return nil, err
	}
	s.enqueueNotification("loan_rejected", updated.ID, updated.Status)
	return updated, nil
}

func (s *LoanService) Handover(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	updated, err := s.repo.Handover(ctx, companyID, loanID, adminID, ip)
	if err != nil {
		return nil, err
	}
	s.enqueueNotification("loan_handover", updated.ID, updated.Status)
	return updated, nil
}

func (s *LoanService) Return(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	updated, err := s.repo.Return(ctx, companyID, loanID, adminID, ip)
	if err != nil {
		return nil, err
	}
	s.enqueueNotification("loan_returned", updated.ID, updated.Status)
	return updated, nil
}

func (s *LoanService) enqueueNotification(event, loanID, status string) {
	if s.queue == nil {
		return
	}
	s.queue.Enqueue(worker.Job{
		Name: event,
		Handler: func(ctx context.Context) error {
			if s.logger != nil {
				s.logger.Info("loan_notification_queued", "event", event, "loan_id", loanID, "status", status)
			}
			return nil
		},
	})
}
