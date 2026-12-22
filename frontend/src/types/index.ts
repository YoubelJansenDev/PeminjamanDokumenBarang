export type UserRole = "employee" | "admin";
export type AssetType = "document" | "item";
export type LoanStatus =
  | "pending"
  | "approved"
  | "borrowed"
  | "completed"
  | "rejected"
  | "cancelled";

export interface User {
  id: string;
  company_id: string;
  company_name?: string;
  full_name: string;
  email: string;
  role: UserRole;
  department: string;
  is_active: boolean;
  last_login_at?: string;
  created_at: string;
}

export interface Asset {
  id: string;
  company_id: string;
  code: string;
  name: string;
  asset_type: AssetType;
  category: string;
  unit_label: string;
  pickup_location: string;
  total_quantity: number;
  available_quantity: number;
  low_stock_threshold: number;
  description?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface LoanRequest {
  id: string;
  company_id: string;
  request_code: string;
  user_id: string;
  user_name: string;
  user_department: string;
  asset_id: string;
  asset_code: string;
  asset_name: string;
  asset_type: AssetType;
  asset_category: string;
  unit_label: string;
  pickup_location: string;
  available_quantity: number;
  total_quantity: number;
  quantity: number;
  borrow_date: string;
  return_date: string;
  purpose: string;
  status: LoanStatus;
  reviewed_by?: string;
  reviewed_at?: string;
  rejection_reason?: string;
  handover_at?: string;
  returned_at?: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardSummary {
  pending_count: number;
  active_count: number;
  completed_count: number;
  recent_loans: LoanRequest[];
}

export interface InventorySummary {
  docs_available: number;
  docs_total: number;
  items_available: number;
  items_total: number;
  unavailable_docs: number;
  unavailable_items: number;
  total_assets: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total_items: number;
  total_pages: number;
}

export interface ApiResponse<T> {
  data: T;
  meta?: PaginationMeta;
}
