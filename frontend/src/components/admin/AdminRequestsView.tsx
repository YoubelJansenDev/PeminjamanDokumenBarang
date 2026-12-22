"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Check,
  X,
  FileText,
  Box,
  AlertCircle,
  PackageCheck,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { apiRequest, ApiError } from "@/lib/api";
import { formatShortDate } from "@/lib/format";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MasterDetailSkeleton } from "@/components/ui/Skeletons";
import { RejectModal } from "@/components/admin/RejectModal";
import { useToast } from "@/components/ui/Toast";
import type {
  ApiResponse,
  AssetType,
  LoanRequest,
  PaginationMeta,
} from "@/types";

interface AdminRequestsViewProps {
  assetType: AssetType;
}

const STATUS_OPTIONS = [
  { value: "", label: "Semua status" },
  { value: "pending", label: "Menunggu" },
  { value: "approved", label: "Disetujui" },
  { value: "borrowed", label: "Dipinjam" },
  { value: "completed", label: "Selesai" },
  { value: "rejected", label: "Ditolak" },
];

export function AdminRequestsView({ assetType }: AdminRequestsViewProps) {
  const { showToast } = useToast();
  const isDoc = assetType === "document";

  const title = isDoc ? "Permintaan dokumen" : "Permintaan barang";
  const subtitle = isDoc
    ? "Tinjau pengajuan dokumen, cek stok, lalu setujui atau tolak permintaan."
    : "Tinjau pengajuan barang, cek stok, lalu setujui atau tolak permintaan.";

  const [items, setItems] = useState<LoanRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total_items: 0,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<LoanRequest | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchRequests = useCallback(async () => {
    setError("");
    try {
      const params = new URLSearchParams({
        asset_type: assetType,
        page: String(page),
        limit: "20",
      });
      if (statusFilter) params.set("status", statusFilter);
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());

      const res = await apiRequest<ApiResponse<LoanRequest[]>>(
        `/admin/loans?${params.toString()}`
      );
      setItems(res.data);
      if (res.meta) setMeta(res.meta);
      setSelectedId((prev) => {
        if (prev && res.data.some((d) => d.id === prev)) return prev;
        return res.data[0]?.id ?? null;
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal memuat daftar permintaan peminjaman."
      );
    } finally {
      setLoading(false);
    }
  }, [assetType, page, statusFilter, debouncedSearch]);

  useEffect(() => {
    setLoading(true);
    fetchRequests();
  }, [fetchRequests]);

  const selected = items.find((item) => item.id === selectedId) || null;

  async function handleAction(
    loan: LoanRequest,
    action: "approve" | "handover" | "return",
    successMessage: string
  ) {
    setActionLoading(true);
    try {
      await apiRequest(`/admin/loans/${loan.id}/${action}`, { method: "PATCH" });
      showToast(successMessage);
      await fetchRequests();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Gagal memproses tindakan.",
        "error"
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRejectConfirm(reason: string) {
    if (!rejectTarget) return;
    setActionLoading(true);
    try {
      await apiRequest(`/admin/loans/${rejectTarget.id}/reject`, {
        method: "PATCH",
        body: { rejection_reason: reason },
      });
      showToast("Permintaan berhasil ditolak dan alasan telah dikirim ke pemohon.");
      setRejectTarget(null);
      await fetchRequests();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Gagal menolak permintaan.",
        "error"
      );
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#167D8D]">
          PENGELOLAAN PEMINJAMAN
        </p>
        <h1 className="mt-1 text-2xl sm:text-[32px] font-bold tracking-[-0.02em] text-[#071B2B]">
          {title}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">{subtitle}</p>
      </div>

      {loading ? (
        <MasterDetailSkeleton />
      ) : error ? (
        <div className="rounded-xl border border-[#FECACA] bg-white p-6 flex items-start gap-3 text-sm text-[#B91C1C]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Master list */}
          <div className="lg:col-span-7 rounded-xl border border-[#DDE3E7] bg-white overflow-hidden">
            <div className="px-5 pt-5 pb-4 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#071B2B]">
                  Daftar pengajuan
                </h2>
                <span className="inline-flex items-center rounded-full bg-[#B9E4E8]/35 px-3 py-1 text-xs font-semibold text-[#167D8D]">
                  {meta.total_items} pengajuan
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-xs">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama, aset, atau ID..."
                    className="w-full h-10 rounded-lg border border-[#DDE3E7] bg-white pl-9 pr-3 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filter status"
                  className="h-10 rounded-lg border border-[#DDE3E7] bg-white px-3 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {items.length === 0 ? (
              <div className="px-6 py-12 text-center border-t border-[#DDE3E7]">
                <p className="text-sm font-semibold text-[#071B2B]">
                  Belum ada pengajuan yang cocok
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Coba ubah kata kunci pencarian atau filter status.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border-t border-[#DDE3E7]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#DDE3E7] text-xs font-medium text-[#64748B]">
                      <th className="py-3 pl-5 pr-3">Pengajuan</th>
                      <th className="py-3 px-3">Pemohon</th>
                      <th className="py-3 px-3 whitespace-nowrap">Masuk</th>
                      <th className="py-3 pl-3 pr-5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DDE3E7]">
                    {items.map((item) => {
                      const active = item.id === selected?.id;
                      return (
                        <tr
                          key={item.id}
                          onClick={() => setSelectedId(item.id)}
                          className={`cursor-pointer transition-colors ${
                            active
                              ? "bg-[#B9E4E8]/25"
                              : "hover:bg-[#F8FAFB]"
                          }`}
                        >
                          <td className="py-3.5 pl-5 pr-3">
                            <p className="text-sm font-semibold text-[#071B2B]">
                              {item.asset_name}
                            </p>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              {item.request_code}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            <p className="text-sm font-semibold text-[#071B2B]">
                              {item.user_name}
                            </p>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              {item.user_department}
                            </p>
                          </td>
                          <td className="py-3.5 px-3 text-xs text-[#64748B] whitespace-nowrap">
                            {formatShortDate(item.created_at)}
                          </td>
                          <td className="py-3.5 pl-3 pr-5">
                            <StatusBadge status={item.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 border-t border-[#DDE3E7] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Menampilkan {items.length} dari {meta.total_items} pengajuan
              </span>
              <div className="flex items-center gap-2">
                {meta.total_pages > 1 && (
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded border border-[#DDE3E7] hover:bg-[#EEEEEE] disabled:opacity-40"
                    aria-label="Halaman sebelumnya"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                )}
                <span>Halaman {meta.page}</span>
                {meta.total_pages > 1 && (
                  <button
                    type="button"
                    disabled={page >= meta.total_pages}
                    onClick={() =>
                      setPage((p) => Math.min(meta.total_pages, p + 1))
                    }
                    className="p-1 rounded border border-[#DDE3E7] hover:bg-[#EEEEEE] disabled:opacity-40"
                    aria-label="Halaman berikutnya"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right: Sticky Detail Panel */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl border border-[#DDE3E7] bg-white p-6 space-y-5">
            {!selected ? (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-[#071B2B]">
                  Pilih salah satu pengajuan
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Detail pemohon dan ketersediaan stok akan tampil di sini.
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full bg-[#B9E4E8]/35 px-3 py-1 text-xs font-semibold text-[#167D8D]">
                    {selected.request_code}
                  </span>
                  <StatusBadge status={selected.status} />
                </div>

                <div>
                  <h2 className="text-xl font-bold text-[#071B2B]">
                    {selected.asset_name}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-1">
                    {selected.asset_code} · {selected.asset_category}
                  </p>
                </div>

                <div className="border-t border-[#DDE3E7] pt-4 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-[#64748B]">Pemohon</p>
                    <p className="font-semibold text-[#071B2B] mt-0.5">
                      {selected.user_name} · {selected.user_department}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B]">Jumlah diminta</p>
                    <p className="font-semibold text-[#071B2B] mt-0.5">
                      {selected.quantity} {selected.unit_label}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B]">Tanggal pinjam</p>
                    <p className="font-semibold text-[#071B2B] mt-0.5">
                      {formatShortDate(selected.borrow_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B]">Tanggal kembali</p>
                    <p className="font-semibold text-[#071B2B] mt-0.5">
                      {formatShortDate(selected.return_date)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-[#64748B]">Keperluan</p>
                  <p className="text-sm font-medium text-[#071B2B] mt-1 leading-relaxed">
                    {selected.purpose}
                  </p>
                </div>

                {/* Live stock box */}
                <div className="rounded-xl bg-[#B9E4E8]/28 border border-[#B9E4E8]/70 px-4 py-3.5 flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white text-[#167D8D] flex items-center justify-center shrink-0">
                    {isDoc ? (
                      <FileText className="w-5 h-5" strokeWidth={1.75} />
                    ) : (
                      <Box className="w-5 h-5" strokeWidth={1.75} />
                    )}
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B]">Tersedia saat ini</p>
                    <p className="text-sm font-bold text-[#071B2B] mt-0.5">
                      {selected.available_quantity} dari {selected.total_quantity}{" "}
                      {selected.unit_label}
                    </p>
                  </div>
                </div>

                {selected.status === "rejected" && selected.rejection_reason && (
                  <div className="rounded-lg border border-[#FECACA] bg-[#FEE2E2]/50 px-3.5 py-3 text-xs text-[#B91C1C]">
                    <p className="font-semibold">Alasan penolakan tercatat</p>
                    <p className="mt-0.5 leading-relaxed">
                      {selected.rejection_reason}
                    </p>
                  </div>
                )}

                {/* Action buttons based on state machine */}
                {selected.status === "pending" && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => setRejectTarget(selected)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#FECACA] bg-white px-4 py-2.5 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        <span>Tolak</span>
                      </button>
                      <button
                        type="button"
                        disabled={
                          actionLoading ||
                          selected.available_quantity < selected.quantity
                        }
                        onClick={() =>
                          handleAction(
                            selected,
                            "approve",
                            "Permintaan disetujui dan stok telah direservasi."
                          )
                        }
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#167D8D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        <span>Setujui</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {selected.available_quantity < selected.quantity
                        ? "Stok saat ini tidak mencukupi untuk menyetujui permintaan."
                        : "Alasan wajib diisi jika permintaan ditolak."}
                    </p>
                  </div>
                )}

                {selected.status === "approved" && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleAction(
                        selected,
                        "handover",
                        "Status diperbarui menjadi Sedang dipinjam."
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#167D8D] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-50 transition-colors"
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Tandai Dipinjam (Serah Terima)</span>
                  </button>
                )}

                {selected.status === "borrowed" && (
                  <button
                    type="button"
                    disabled={actionLoading}
                    onClick={() =>
                      handleAction(
                        selected,
                        "return",
                        "Pengembalian dicatat dan stok telah kembali ke inventaris."
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Tandai Selesai (Dikembalikan)</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <RejectModal
        loan={rejectTarget}
        submitting={actionLoading}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleRejectConfirm}
      />
    </div>
  );
}
