"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FileText,
  Box,
  Info,
  Search,
  Plus,
  Pencil,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { KpiGridSkeleton, TableSkeleton } from "@/components/ui/Skeletons";
import { AssetFormModal } from "@/components/admin/AssetFormModal";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, ApiError } from "@/lib/api";
import { getStockBadge } from "@/lib/format";
import type { ApiResponse, Asset, InventorySummary } from "@/types";

function AvailabilityTable({
  title,
  icon,
  assets,
  onEdit,
}: {
  title: string;
  icon: "doc" | "box";
  assets: Asset[];
  onEdit: (asset: Asset) => void;
}) {
  return (
    <section className="rounded-xl border border-[#DDE3E7] bg-white overflow-hidden">
      <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#DDE3E7]">
        <div className="flex items-center gap-2.5">
          {icon === "doc" ? (
            <FileText className="w-[18px] h-[18px] text-[#167D8D]" strokeWidth={1.75} />
          ) : (
            <Box className="w-[18px] h-[18px] text-[#167D8D]" strokeWidth={1.75} />
          )}
          <h2 className="text-base font-bold text-[#071B2B]">{title}</h2>
        </div>
        <span className="inline-flex items-center rounded-full bg-[#B9E4E8]/35 px-2.5 py-0.5 text-xs font-semibold text-[#167D8D]">
          {assets.length} aset
        </span>
      </div>

      {assets.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-[#64748B]">
          Tidak ada aset yang cocok dengan pencarian.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#DDE3E7] text-xs font-medium text-[#64748B]">
                <th className="py-3 pl-5 pr-3">Kode aset</th>
                <th className="py-3 px-3">Nama aset</th>
                <th className="py-3 px-3">Kategori</th>
                <th className="py-3 px-3">Tersedia</th>
                <th className="py-3 px-3">Total</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 pl-3 pr-5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE3E7]">
              {assets.map((asset) => {
                const badge = getStockBadge(asset);
                return (
                  <tr
                    key={asset.id}
                    className="hover:bg-[#F8FAFB] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-3 text-xs font-medium text-[#64748B] whitespace-nowrap">
                      {asset.code}
                    </td>
                    <td className="py-3.5 px-3 text-sm font-semibold text-[#071B2B]">
                      {asset.name}
                    </td>
                    <td className="py-3.5 px-3 text-sm text-[#64748B]">
                      {asset.category}
                    </td>
                    <td
                      className={`py-3.5 px-3 text-sm font-semibold whitespace-nowrap ${badge.countColor}`}
                    >
                      {asset.available_quantity} {asset.unit_label}
                    </td>
                    <td className="py-3.5 px-3 text-sm text-[#64748B]">
                      {asset.total_quantity}
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${badge.bg} ${badge.text}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => onEdit(asset)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#DDE3E7] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#071B2B] hover:bg-[#EEEEEE]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AvailabilityContent() {
  const { showToast } = useToast();

  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadData = useCallback(async () => {
    setError("");
    try {
      const q = debouncedSearch.trim()
        ? `?limit=50&search=${encodeURIComponent(debouncedSearch.trim())}`
        : "?limit=50";

      const [sumRes, assetsRes] = await Promise.all([
        apiRequest<ApiResponse<InventorySummary>>("/admin/inventory/summary"),
        apiRequest<ApiResponse<Asset[]>>(`/assets${q}`),
      ]);
      setSummary(sumRes.data);
      setAssets(assetsRes.data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat data ketersediaan inventaris."
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleSaveAsset(
    payload: Record<string, unknown>,
    editingId?: string
  ) {
    try {
      if (editingId) {
        await apiRequest(`/admin/assets/${editingId}`, {
          method: "PATCH",
          body: payload,
        });
        showToast("Data aset berhasil diperbarui.");
      } else {
        await apiRequest("/admin/assets", {
          method: "POST",
          body: payload,
        });
        showToast("Aset baru berhasil ditambahkan.");
      }
      await loadData();
    } catch (err) {
      throw new Error(
        err instanceof ApiError ? err.message : "Gagal menyimpan data aset."
      );
    }
  }

  const docAssets = assets.filter((a) => a.asset_type === "document");
  const itemAssets = assets.filter((a) => a.asset_type === "item");
  const totalUnavailable = summary
    ? summary.unavailable_docs + summary.unavailable_items
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#167D8D]">
            INVENTARIS PERUSAHAAN
          </p>
          <h1 className="mt-1 text-2xl sm:text-[32px] font-bold tracking-[-0.02em] text-[#071B2B]">
            Ketersediaan
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            Lihat jumlah salinan dokumen dan unit barang yang masih bisa
            dipinjam.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#167D8D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#116471] transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah aset</span>
        </button>
      </div>

      {loading ? (
        <>
          <KpiGridSkeleton count={3} />
          <TableSkeleton rows={4} />
        </>
      ) : error ? (
        <div className="rounded-xl border border-[#FECACA] bg-white p-6 flex items-start gap-3 text-sm text-[#B91C1C]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      ) : (
        summary && (
          <>
            {/* 3 Inventory KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#DDE3E7] bg-white p-6">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#64748B]">
                    Dokumen tersedia
                  </p>
                  <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center">
                    <FileText className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-4 text-[30px] font-bold tracking-tight text-[#071B2B]">
                  {summary.docs_available} / {summary.docs_total}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  salinan siap dipinjam
                </p>
              </div>

              <div className="rounded-xl border border-[#DDE3E7] bg-white p-6">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#64748B]">
                    Barang tersedia
                  </p>
                  <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center">
                    <Box className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-4 text-[30px] font-bold tracking-tight text-[#071B2B]">
                  {summary.items_available} / {summary.items_total}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  unit siap dipinjam
                </p>
              </div>

              <div className="rounded-xl border border-[#DDE3E7] bg-white p-6">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium text-[#64748B]">
                    Tidak tersedia
                  </p>
                  <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center">
                    <Info className="w-5 h-5" strokeWidth={1.75} />
                  </div>
                </div>
                <p className="mt-4 text-[30px] font-bold tracking-tight text-[#071B2B]">
                  {totalUnavailable} aset
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {summary.unavailable_docs} dokumen dan{" "}
                  {summary.unavailable_items} barang
                </p>
              </div>
            </section>

            {/* Search bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative w-full max-w-xs">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama atau kode aset..."
                  className="w-full h-10 rounded-lg border border-[#DDE3E7] bg-white pl-9 pr-3 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                />
              </div>
              <p className="text-xs text-[#64748B]">
                {summary.total_assets} aset dalam inventaris
              </p>
            </div>

            {/* Separate Document & Item Tables */}
            <AvailabilityTable
              title="Dokumen"
              icon="doc"
              assets={docAssets}
              onEdit={(a) => {
                setEditing(a);
                setModalOpen(true);
              }}
            />

            <AvailabilityTable
              title="Barang"
              icon="box"
              assets={itemAssets}
              onEdit={(a) => {
                setEditing(a);
                setModalOpen(true);
              }}
            />
          </>
        )
      )}

      <AssetFormModal
        open={modalOpen}
        editing={editing}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveAsset}
      />
    </div>
  );
}

export default function AdminAvailabilityPage() {
  return (
    <RoleGuard allowedRole="admin">
      <AppShell role="admin" breadcrumb="Ketersediaan">
        <AvailabilityContent />
      </AppShell>
    </RoleGuard>
  );
}
