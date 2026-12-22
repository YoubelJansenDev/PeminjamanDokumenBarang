package model

import "time"

type Company struct {
	ID       string `json:"id"`
	Name     string `json:"name"`
	Slug     string `json:"slug"`
	Domain   string `json:"domain,omitempty"`
	IsActive bool   `json:"is_active"`
}

type User struct {
	ID           string     `json:"id"`
	CompanyID    string     `json:"company_id"`
	CompanyName  string     `json:"company_name,omitempty"`
	FullName     string     `json:"full_name"`
	Email        string     `json:"email"`
	PasswordHash string     `json:"-"`
	Role         string     `json:"role"`
	Department   string     `json:"department"`
	IsActive     bool       `json:"is_active"`
	LastLoginAt  *time.Time `json:"last_login_at,omitempty"`
	CreatedAt    time.Time  `json:"created_at"`
}

type Asset struct {
	ID                string    `json:"id"`
	CompanyID         string    `json:"company_id"`
	Code              string    `json:"code"`
	Name              string    `json:"name"`
	AssetType         string    `json:"asset_type"`
	Category          string    `json:"category"`
	UnitLabel         string    `json:"unit_label"`
	PickupLocation    string    `json:"pickup_location"`
	TotalQuantity     int       `json:"total_quantity"`
	AvailableQuantity int       `json:"available_quantity"`
	LowStockThreshold int       `json:"low_stock_threshold"`
	Description       string    `json:"description,omitempty"`
	IsActive          bool      `json:"is_active"`
	CreatedAt         time.Time `json:"created_at"`
	UpdatedAt         time.Time `json:"updated_at"`
}

type LoanRequest struct {
	ID                string     `json:"id"`
	CompanyID         string     `json:"company_id"`
	RequestCode       string     `json:"request_code"`
	UserID            string     `json:"user_id"`
	UserName          string     `json:"user_name"`
	UserDepartment    string     `json:"user_department"`
	AssetID           string     `json:"asset_id"`
	AssetCode         string     `json:"asset_code"`
	AssetName         string     `json:"asset_name"`
	AssetType         string     `json:"asset_type"`
	AssetCategory     string     `json:"asset_category"`
	UnitLabel         string     `json:"unit_label"`
	PickupLocation    string     `json:"pickup_location"`
	AvailableQuantity int        `json:"available_quantity"`
	TotalQuantity     int        `json:"total_quantity"`
	Quantity          int        `json:"quantity"`
	BorrowDate        string     `json:"borrow_date"`
	ReturnDate        string     `json:"return_date"`
	Purpose           string     `json:"purpose"`
	Status            string     `json:"status"`
	ReviewedBy        *string    `json:"reviewed_by,omitempty"`
	ReviewedAt        *time.Time `json:"reviewed_at,omitempty"`
	RejectionReason   *string    `json:"rejection_reason,omitempty"`
	HandoverAt        *time.Time `json:"handover_at,omitempty"`
	ReturnedAt        *time.Time `json:"returned_at,omitempty"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

type DashboardSummary struct {
	PendingCount   int           `json:"pending_count"`
	ActiveCount    int           `json:"active_count"`
	CompletedCount int           `json:"completed_count"`
	RecentLoans    []LoanRequest `json:"recent_loans"`
}

type InventorySummary struct {
	DocsAvailable    int `json:"docs_available"`
	DocsTotal        int `json:"docs_total"`
	ItemsAvailable   int `json:"items_available"`
	ItemsTotal       int `json:"items_total"`
	UnavailableDocs  int `json:"unavailable_docs"`
	UnavailableItems int `json:"unavailable_items"`
	TotalAssets      int `json:"total_assets"`
}

type PaginationMeta struct {
	Page       int `json:"page"`
	Limit      int `json:"limit"`
	TotalItems int `json:"total_items"`
	TotalPages int `json:"total_pages"`
}

// Request DTOs

type LoginRequest struct {
	Email      string `json:"email" validate:"required,email,max=255"`
	Password   string `json:"password" validate:"required,min=1,max=128"`
	RememberMe bool   `json:"remember_me"`
}

type ForgotPasswordRequest struct {
	Email string `json:"email" validate:"required,email,max=255"`
}

type ResetPasswordRequest struct {
	Token       string `json:"token" validate:"required,min=16,max=256"`
	NewPassword string `json:"new_password" validate:"required,min=8,max=128"`
}

type CreateLoanRequest struct {
	AssetID    string `json:"asset_id" validate:"required,uuid4"`
	Quantity   int    `json:"quantity" validate:"required,min=1,max=100"`
	BorrowDate string `json:"borrow_date" validate:"required,datetime=2006-01-02"`
	ReturnDate string `json:"return_date" validate:"required,datetime=2006-01-02"`
	Purpose    string `json:"purpose" validate:"required,min=5,max=1000"`
}

type RejectLoanRequest struct {
	RejectionReason string `json:"rejection_reason" validate:"required,min=5,max=1000"`
}

type CreateAssetRequest struct {
	Code              string `json:"code" validate:"required,min=3,max=32"`
	Name              string `json:"name" validate:"required,min=2,max=200"`
	AssetType         string `json:"asset_type" validate:"required,oneof=document item"`
	Category          string `json:"category" validate:"required,min=2,max=100"`
	PickupLocation    string `json:"pickup_location" validate:"required,min=2,max=200"`
	TotalQuantity     int    `json:"total_quantity" validate:"min=0,max=10000"`
	LowStockThreshold int    `json:"low_stock_threshold" validate:"min=0,max=1000"`
	Description       string `json:"description" validate:"max=1000"`
}

type UpdateAssetRequest struct {
	Name              *string `json:"name" validate:"omitempty,min=2,max=200"`
	Category          *string `json:"category" validate:"omitempty,min=2,max=100"`
	PickupLocation    *string `json:"pickup_location" validate:"omitempty,min=2,max=200"`
	TotalQuantity     *int    `json:"total_quantity" validate:"omitempty,min=0,max=10000"`
	LowStockThreshold *int    `json:"low_stock_threshold" validate:"omitempty,min=0,max=1000"`
	Description       *string `json:"description" validate:"omitempty,max=1000"`
	IsActive          *bool   `json:"is_active"`
}
