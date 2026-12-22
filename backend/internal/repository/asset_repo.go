package repository

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"titip/backend/internal/model"
)

var ErrInvalidStock = errors.New("jumlah stok total tidak boleh lebih kecil dari stok yang sedang dipinjam")

type AssetRepository struct {
	pool *pgxpool.Pool
}

func NewAssetRepository(pool *pgxpool.Pool) *AssetRepository {
	return &AssetRepository{pool: pool}
}

type AssetFilter struct {
	CompanyID   string
	AssetType   string
	Search      string
	IncludeAll  bool
	Page        int
	Limit       int
}

func (r *AssetRepository) List(ctx context.Context, f AssetFilter) ([]model.Asset, int, error) {
	conditions := []string{"company_id = $1"}
	args := []any{f.CompanyID}
	argIdx := 2

	if !f.IncludeAll {
		conditions = append(conditions, "is_active = TRUE")
	}
	if f.AssetType != "" {
		conditions = append(conditions, fmt.Sprintf("asset_type = $%d::asset_type", argIdx))
		args = append(args, f.AssetType)
		argIdx++
	}
	if s := strings.TrimSpace(f.Search); s != "" {
		conditions = append(conditions, fmt.Sprintf("(name ILIKE $%d OR code ILIKE $%d OR category ILIKE $%d)", argIdx, argIdx, argIdx))
		args = append(args, "%"+s+"%")
		argIdx++
	}

	whereClause := strings.Join(conditions, " AND ")

	var total int
	countQ := fmt.Sprintf("SELECT COUNT(*) FROM assets WHERE %s", whereClause)
	if err := r.pool.QueryRow(ctx, countQ, args...).Scan(&total); err != nil {
		return nil, 0, err
	}

	offset := (f.Page - 1) * f.Limit
	listQ := fmt.Sprintf(`
		SELECT id, company_id, code, name, asset_type::text, category, unit_label,
		       pickup_location, total_quantity, available_quantity, low_stock_threshold,
		       COALESCE(description, ''), is_active, created_at, updated_at
		FROM assets
		WHERE %s
		ORDER BY asset_type ASC, code ASC
		LIMIT $%d OFFSET $%d
	`, whereClause, argIdx, argIdx+1)

	args = append(args, f.Limit, offset)
	rows, err := r.pool.Query(ctx, listQ, args...)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	assets := make([]model.Asset, 0)
	for rows.Next() {
		var a model.Asset
		if err := rows.Scan(
			&a.ID, &a.CompanyID, &a.Code, &a.Name, &a.AssetType, &a.Category, &a.UnitLabel,
			&a.PickupLocation, &a.TotalQuantity, &a.AvailableQuantity, &a.LowStockThreshold,
			&a.Description, &a.IsActive, &a.CreatedAt, &a.UpdatedAt,
		); err != nil {
			return nil, 0, err
		}
		assets = append(assets, a)
	}
	return assets, total, rows.Err()
}

func (r *AssetRepository) GetInventorySummary(ctx context.Context, companyID string) (*model.InventorySummary, error) {
	const q = `
		SELECT
			COALESCE(SUM(CASE WHEN asset_type = 'document' THEN available_quantity ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN asset_type = 'document' THEN total_quantity ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN asset_type = 'item' THEN available_quantity ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN asset_type = 'item' THEN total_quantity ELSE 0 END), 0),
			COALESCE(COUNT(*) FILTER (WHERE asset_type = 'document' AND available_quantity = 0), 0),
			COALESCE(COUNT(*) FILTER (WHERE asset_type = 'item' AND available_quantity = 0), 0),
			COUNT(*)
		FROM assets
		WHERE company_id = $1 AND is_active = TRUE
	`
	var s model.InventorySummary
	err := r.pool.QueryRow(ctx, q, companyID).Scan(
		&s.DocsAvailable, &s.DocsTotal,
		&s.ItemsAvailable, &s.ItemsTotal,
		&s.UnavailableDocs, &s.UnavailableItems,
		&s.TotalAssets,
	)
	if err != nil {
		return nil, err
	}
	return &s, nil
}

func (r *AssetRepository) Create(ctx context.Context, companyID, actorID, ip string, req model.CreateAssetRequest) (*model.Asset, error) {
	unitLabel := "unit"
	if req.AssetType == "document" {
		unitLabel = "salinan"
	}

	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	const q = `
		INSERT INTO assets (
			company_id, code, name, asset_type, category, unit_label,
			pickup_location, total_quantity, available_quantity, low_stock_threshold, description
		) VALUES ($1, $2, $3, $4::asset_type, $5, $6, $7, $8, $8, $9, NULLIF($10, ''))
		RETURNING id, company_id, code, name, asset_type::text, category, unit_label,
		          pickup_location, total_quantity, available_quantity, low_stock_threshold,
		          COALESCE(description, ''), is_active, created_at, updated_at
	`
	var a model.Asset
	err = tx.QueryRow(ctx, q,
		companyID, strings.ToUpper(strings.TrimSpace(req.Code)), strings.TrimSpace(req.Name),
		req.AssetType, strings.TrimSpace(req.Category), unitLabel,
		strings.TrimSpace(req.PickupLocation), req.TotalQuantity,
		req.LowStockThreshold, strings.TrimSpace(req.Description),
	).Scan(
		&a.ID, &a.CompanyID, &a.Code, &a.Name, &a.AssetType, &a.Category, &a.UnitLabel,
		&a.PickupLocation, &a.TotalQuantity, &a.AvailableQuantity, &a.LowStockThreshold,
		&a.Description, &a.IsActive, &a.CreatedAt, &a.UpdatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrConflict
		}
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{"code": a.Code, "total_quantity": a.TotalQuantity})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'asset', $3, 'created', $4, $5)
	`, companyID, actorID, a.ID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &a, nil
}

func (r *AssetRepository) Update(ctx context.Context, companyID, assetID, actorID, ip string, req model.UpdateAssetRequest) (*model.Asset, error) {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var current model.Asset
	err = tx.QueryRow(ctx, `
		SELECT id, company_id, code, name, asset_type::text, category, unit_label,
		       pickup_location, total_quantity, available_quantity, low_stock_threshold,
		       COALESCE(description, ''), is_active, created_at, updated_at
		FROM assets
		WHERE id = $1 AND company_id = $2
		FOR UPDATE
	`, assetID, companyID).Scan(
		&current.ID, &current.CompanyID, &current.Code, &current.Name, &current.AssetType, &current.Category, &current.UnitLabel,
		&current.PickupLocation, &current.TotalQuantity, &current.AvailableQuantity, &current.LowStockThreshold,
		&current.Description, &current.IsActive, &current.CreatedAt, &current.UpdatedAt,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}

	name := current.Name
	if req.Name != nil {
		name = strings.TrimSpace(*req.Name)
	}
	category := current.Category
	if req.Category != nil {
		category = strings.TrimSpace(*req.Category)
	}
	pickup := current.PickupLocation
	if req.PickupLocation != nil {
		pickup = strings.TrimSpace(*req.PickupLocation)
	}
	lowStock := current.LowStockThreshold
	if req.LowStockThreshold != nil {
		lowStock = *req.LowStockThreshold
	}
	desc := current.Description
	if req.Description != nil {
		desc = strings.TrimSpace(*req.Description)
	}
	isActive := current.IsActive
	if req.IsActive != nil {
		isActive = *req.IsActive
	}

	newTotal := current.TotalQuantity
	newAvailable := current.AvailableQuantity
	if req.TotalQuantity != nil {
		inUse := current.TotalQuantity - current.AvailableQuantity
		if *req.TotalQuantity < inUse {
			return nil, ErrInvalidStock
		}
		newTotal = *req.TotalQuantity
		newAvailable = newTotal - inUse
	}

	var updated model.Asset
	err = tx.QueryRow(ctx, `
		UPDATE assets
		SET name = $1,
		    category = $2,
		    pickup_location = $3,
		    total_quantity = $4,
		    available_quantity = $5,
		    low_stock_threshold = $6,
		    description = NULLIF($7, ''),
		    is_active = $8
		WHERE id = $9 AND company_id = $10
		RETURNING id, company_id, code, name, asset_type::text, category, unit_label,
		          pickup_location, total_quantity, available_quantity, low_stock_threshold,
		          COALESCE(description, ''), is_active, created_at, updated_at
	`, name, category, pickup, newTotal, newAvailable, lowStock, desc, isActive, assetID, companyID).Scan(
		&updated.ID, &updated.CompanyID, &updated.Code, &updated.Name, &updated.AssetType, &updated.Category, &updated.UnitLabel,
		&updated.PickupLocation, &updated.TotalQuantity, &updated.AvailableQuantity, &updated.LowStockThreshold,
		&updated.Description, &updated.IsActive, &updated.CreatedAt, &updated.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	meta, _ := json.Marshal(map[string]any{
		"old_total":     current.TotalQuantity,
		"new_total":     updated.TotalQuantity,
		"new_available": updated.AvailableQuantity,
	})
	_, _ = tx.Exec(ctx, `
		INSERT INTO audit_logs (company_id, actor_id, entity_type, entity_id, action, metadata, ip_address)
		VALUES ($1, $2, 'asset', $3, 'stock_updated', $4, $5)
	`, companyID, actorID, updated.ID, meta, ip)

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	return &updated, nil
}
