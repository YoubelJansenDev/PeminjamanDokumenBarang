package service

import (
	"context"

	"titip/backend/internal/model"
	"titip/backend/internal/repository"
)

type AssetService struct {
	repo *repository.AssetRepository
}

func NewAssetService(repo *repository.AssetRepository) *AssetService {
	return &AssetService{repo: repo}
}

func (s *AssetService) List(ctx context.Context, f repository.AssetFilter) ([]model.Asset, model.PaginationMeta, error) {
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

func (s *AssetService) GetInventorySummary(ctx context.Context, companyID string) (*model.InventorySummary, error) {
	return s.repo.GetInventorySummary(ctx, companyID)
}

func (s *AssetService) Create(ctx context.Context, companyID, actorID, ip string, req model.CreateAssetRequest) (*model.Asset, error) {
	return s.repo.Create(ctx, companyID, actorID, ip, req)
}

func (s *AssetService) Update(ctx context.Context, companyID, assetID, actorID, ip string, req model.UpdateAssetRequest) (*model.Asset, error) {
	return s.repo.Update(ctx, companyID, assetID, actorID, ip, req)
}
