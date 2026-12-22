package repository

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"titip/backend/internal/model"
)

var (
	ErrInsufficientStock = errors.New("stok aset tidak mencukupi")
	ErrInvalidTransition = errors.New("status pengajuan tidak memungkinkan tindakan ini")
)

type LoanRepository struct {
	pool *pgxpool.Pool
}

func NewLoanRepository(pool *pgxpool.Pool) *LoanRepository {
	return &LoanRepository{pool: pool}
}

const loanSelectCols = `
	lr.id, lr.company_id, lr.request_code,
	lr.user_id, u.full_name, u.department,
	lr.asset_id, a.code, a.name, lr.asset_type::text, a.category, a.unit_label,
	a.pickup_location, a.available_quantity, a.total_quantity,
	lr.quantity, TO_CHAR(lr.borrow_date, 'YYYY-MM-DD'), TO_CHAR(lr.return_date, 'YYYY-MM-DD'),
	lr.purpose, lr.status::text,
	lr.reviewed_by, lr.reviewed_at, lr.rejection_reason,
	lr.handover_at, lr.returned_at,
	lr.created_at, lr.updated_at
`

func scanLoanRow(row pgx.Row) (model.LoanRequest, error) {
	var lr model.LoanRequest
	err := row.Scan(
		&lr.ID, &lr.CompanyID, &lr.RequestCode,
		&lr.UserID, &lr.UserName, &lr.UserDepartment,
		&lr.AssetID, &lr.AssetCode, &lr.AssetName, &lr.AssetType, &lr.AssetCategory, &lr.UnitLabel,
		&lr.PickupLocation, &lr.AvailableQuantity, &lr.TotalQuantity,
		&lr.Quantity, &lr.BorrowDate, &lr.ReturnDate,
		&lr.Purpose, &lr.Status,
		&lr.ReviewedBy, &lr.ReviewedAt, &lr.RejectionReason,
		&lr.HandoverAt, &lr.ReturnedAt,
		&lr.CreatedAt, &lr.UpdatedAt,
	)
	return lr, err
}

func (r *LoanRepository) GetDashboardSummary(ctx context.Context, companyID, userID string) (*model.DashboardSummary, error) {
	const countQ = `
		SELECT
			COALESCE(COUNT(*) FILTER (WHERE status = 'pending'), 0),
			COALESCE(COUNT(*) FILTER (WHERE status IN ('approved', 'borrowed')), 0),
			COALESCE(COUNT(*) FILTER (WHERE status = 'completed'), 0)
		FROM loan_requests
		WHERE company_id = $1 AND user_id = $2
	`
	var summary model.DashboardSummary
	if err := r.pool.QueryRow(ctx, countQ, companyID, userID).Scan(
		&summary.PendingCount, &summary.ActiveCount, &summary.CompletedCount,
	); err != nil {
		return nil, err
	}

	recentQ := fmt.Sprintf(`
		SELECT %s
		FROM loan_requests lr
		JOIN users u ON u.id = lr.user_id
		JOIN assets a ON a.id = lr.asset_id
		WHERE lr.company_id = $1 AND lr.user_id = $2
		ORDER BY lr.created_at DESC
		LIMIT 5
	`, loanSelectCols)
	rows, err := r.pool.Query(ctx, recentQ, companyID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	summary.RecentLoans = make([]model.LoanRequest, 0)
	for rows.Next() {
		lr, err := scanLoanRow(rows)
		if err != nil {
			return nil, err
		}
		summary.RecentLoans = append(summary.RecentLoans, lr)
	}
	return &summary, rows.Err()
}

type LoanFilter struct {
	CompanyID string
	UserID    string // non-empty untuk query karyawan (anti-IDOR)
	AssetType string
	Status    string
	Search    string
	Page      int
	Limit     int
}

func (r *LoanRepository) List(ctx context.Context, f LoanFilter) ([]model.LoanRequest, int, error) {
	conditions := []string{"lr.company_id = $1"}
	args := []any{f.CompanyID}
	argIdx := 2

	if f.UserID != "" {
		conditions = append(conditions, fmt.Sprintf("lr.user_id = $%d", argIdx))
		args = append(args, f.UserID)
		argIdx++
	}
	if f.AssetType != "" {
		conditions = append(conditions, fmt.Sprintf("lr.asset_type = $%d::asset_type", argIdx))
		args = append(args, f.AssetType)
		argIdx++
	}
	if f.Status != "" {
		conditions = append(conditions, fmt.Sprintf("lr.status = $%d::loan_status", argIdx))
		args = append(args, f.Status)
		argIdx++
	}
	if s := strings.TrimSpace(f.Search); s != "" {
		conditions = append(conditions, fmt.Sprintf(
			"(lr.request_code ILIKE $%d OR a.name ILIKE $%d OR a.code ILIKE $%d OR u.full_name ILIKE $%d)",
			argIdx, argIdx, argIdx, argIdx,
		))
		args = append(args, "%"+s+"%")
		argIdx++
	}

	whereClause := strings.Join(conditions, " AND ")

	var total int
	countQ := fmt.Sprintf(`
		SELECT COUNT(*)
		FROM loan_requests lr
		JOIN users u ON u.id = lr.user_id
		JOIN assets a ON a.id = lr.asset_id
		WHERE %s
	`, whereClause)
	if err := r.pool.QueryRow(ctx, countQ, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	offset := (f.Page - 1) * f.Limit
	listQ := fmt.Sprintf(`
		SELECT %s
		FROM loan_requests lr
		JOIN users u ON u.id = lr.user_id
		JOIN assets a ON a.id = lr.asset_id
		WHERE %s
		ORDER BY lr.created_at DESC
		LIMIT $%d OFFSET $%d
	`, loanSelectCols, whereClause, argIdx, argIdx+1)
	args = append(args, f.Limit, offset)

	rows, err := r.pool.Query(ctx, listQ, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	items := make([]model.LoanRequest, 0)
	for rows.Next() {
		lr, err := scanLoanRow(rows)
		if err != nil {
			return nil, 0, err
		}
		items = append(items, lr)
	}
	return items, total, rows.Err()
}

func (r *LoanRepository) GetByID(ctx context.Context, companyID, loanID, userID string) (*model.LoanRequest, error) {
	conditions := "lr.id = $1 AND lr.company_id = $2"
	args := []any{loanID, companyID}
	if userID != "" {
		conditions += " AND lr.user_id = $3"
		args = append(args, userID)
	}

	q := fmt.Sprintf(`
		SELECT %s
		FROM loan_requests lr
		JOIN users u ON u.id = lr.user_id
		JOIN assets a ON a.id = lr.asset_id
		WHERE %s
		LIMIT 1
	`, loanSelectCols, conditions)
	lr, err := scanLoanRow(r.pool.QueryRow(ctx, q, args...))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &lr, nil
}

func (r *LoanRepository) Create(ctx context.Context, companyID, userID, ip string, req model.CreateLoanRequest) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var assetType string
	var available int
	var isActive bool
	err = tx.QueryRow(ctx, `
		SELECT asset_type::text, available_quantity, is_active
		FROM assets
		WHERE id = $1 AND company_id = $2
	`, req.AssetID, companyID).Scan(&assetType, &available, &isActive)
	if errors.Is(err, pgx.ErrNoRows) || !isActive {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	if req.Quantity > available {
		return nil, ErrInsufficientStock
	}

	var seqVal int64
	var prefix string
	if assetType == "document" {
		prefix = "PM-D"
		err = tx.QueryRow(ctx, "SELECT nextval('seq_loan_document')").Scan(&seqVal)
	} else {
		prefix = "PM-B"
		err = tx.QueryRow(ctx, "SELECT nextval('seq_loan_item')").Scan(&seqVal)
	}
	if err != nil {
		return nil, err
	}
	requestCode := fmt.Sprintf("%s-%04d", prefix, seqVal)

	var loanID string
	err = tx.QueryRow(ctx, `
		INSERT INTO loan_requests (
			company_id, request_code, user_id, asset_id, asset_type,
			quantity, borrow_date, return_date, purpose, status
		) VALUES ($1, $2, $3, $4, $5::asset_type, $6, $7::date, $8::date, $9, 'pending')
		RETURNING id
	`, companyID, requestCode, userID, req.AssetID, assetType,
		req.Quantity, req.BorrowDate, req.ReturnDate, strings.TrimSpace(req.Purpose),
	).Scan(&loanID)
	if err != nil {
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{
		"request_code": requestCode,
		"asset_id":     req.AssetID,
		"quantity":     req.Quantity,
	})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'created', $4, $5)
	`, companyID, userID, loanID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetByID(ctx, companyID, loanID, userID)
}

func (r *LoanRepository) CancelByEmployee(ctx context.Context, companyID, loanID, userID, ip string) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var status string
	err = tx.QueryRow(ctx, `
		SELECT status::text
		FROM loan_requests
		WHERE id = $1 AND company_id = $2 AND user_id = $3
		FOR UPDATE
	`, loanID, companyID, userID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "pending" {
		return nil, ErrInvalidTransition
	}

	if _, err := tx.Exec(ctx, `UPDATE loan_requests SET status = 'cancelled' WHERE id = $1`, loanID); err != nil {
		return nil, err
	}

	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'cancelled', '{}'::jsonb, $4)
	`, companyID, userID, loanID, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetByID(ctx, companyID, loanID, userID)
}

func (r *LoanRepository) Approve(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var assetID, status string
	var qty int
	err = tx.QueryRow(ctx, `
		SELECT asset_id, quantity, status::text
		FROM loan_requests
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, loanID, companyID).Scan(&assetID, &qty, &status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "pending" {
		return nil, ErrInvalidTransition
	}

	var available int
	err = tx.QueryRow(ctx, `
		SELECT available_quantity
		FROM assets
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, assetID, companyID).Scan(&available)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if available < qty {
		return nil, ErrInsufficientStock
	}

	if _, err := tx.Exec(ctx, `
		UPDATE assets SET available_quantity = available_quantity - $1 WHERE id = $2
	`, qty, assetID); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE loan_requests
		SET status = 'approved', reviewed_by = $1, reviewed_at = NOW()
		WHERE id = $2
	`, adminID, loanID); err != nil {
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{"quantity_reserved": qty, "previous_available": available})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'approved', $4, $5)
	`, companyID, adminID, loanID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetByID(ctx, companyID, loanID, "")
}

func (r *LoanRepository) Reject(ctx context.Context, companyID, loanID, adminID, reason, ip string) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var status string
	err = tx.QueryRow(ctx, `
		SELECT status::text
		FROM loan_requests
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, loanID, companyID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "pending" {
		return nil, ErrInvalidTransition
	}

	trimmedReason := strings.TrimSpace(reason)
	if _, err := tx.Exec(ctx, `
		UPDATE loan_requests
		SET status = 'rejected', reviewed_by = $1, reviewed_at = NOW(), rejection_reason = $2
		WHERE id = $3
	`, adminID, trimmedReason, loanID); err != nil {
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{"reason": trimmedReason})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'rejected', $4, $5)
	`, companyID, adminID, loanID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetByID(ctx, companyID, loanID, "")
}

func (r *LoanRepository) Handover(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var status string
	err = tx.QueryRow(ctx, `
		SELECT status::text
		FROM loan_requests
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, loanID, companyID).Scan(&status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "approved" {
		return nil, ErrInvalidTransition
	}

	if _, err := tx.Exec(ctx, `
		UPDATE loan_requests
		SET status = 'borrowed', handover_by = $1, handover_at = NOW()
		WHERE id = $2
	`, adminID, loanID); err != nil {
		return nil, err
	}

	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'handover', '{}'::jsonb, $4)
	`, companyID, adminID, loanID, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetByID(ctx, companyID, loanID, "")
}

func (r *LoanRepository) Return(ctx context.Context, companyID, loanID, adminID, ip string) (*model.LoanRequest, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var assetID, status string
	var qty int
	err = tx.QueryRow(ctx, `
		SELECT asset_id, quantity, status::text
		FROM loan_requests
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, loanID, companyID).Scan(&assetID, &qty, &status)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	if status != "borrowed" {
		return nil, ErrInvalidTransition
	}

	var available, total int
	err = tx.QueryRow(ctx, `
		SELECT available_quantity, total_quantity
		FROM assets
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, assetID, companyID).Scan(&available, &total)
	if err != nil {
		return nil, err
	}

	newAvailable := available + qty
	if newAvailable > total {
		newAvailable = total
	}

	if _, err := tx.Exec(ctx, `
		UPDATE assets SET available_quantity = $1 WHERE id = $2
	`, newAvailable, assetID); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `
		UPDATE loan_requests
		SET status = 'completed', returned_by = $1, returned_at = NOW()
		WHERE id = $2
	`, adminID, loanID); err != nil {
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{"quantity_returned": qty, "new_available": newAvailable})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'loan_request', $3, 'returned', $4, $5)
	`, companyID, adminID, loanID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return r.GetByID(ctx, companyID, loanID, "")
}
