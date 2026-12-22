"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Box,
  Check,
  FileText,
  AlertCircle,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { KpiGridSkeleton, TableSkeleton } from "@/components/ui/Skeletons";
import { LoanDetailModal } from "@/components/employee/LoanDetailModal";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/components/ui/Toast";
import { apiRequest, ApiError } from "@/lib/api";
import { formatHeroDate, formatShortDate, getFirstName } from "@/lib/format";
import type { ApiResponse, DashboardSummary, LoanRequest } from "@/types";

function EmployeeDashboardContent() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedLoan, setSelectedLoan] = useState<LoanRequest | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadSummary = useCallback(async () => {
    setError("");
    try {
      const res = await apiRequest<ApiResponse<DashboardSummary>>(
        "/dashboard/summary"
      );
      setSummary(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data beranda."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  async function handleCancel(loan: LoanRequest) {
    setCancelling(true);
    try {
      await apiRequest(`/loans/${loan.id}/cancel`, { method: "PATCH" });
      showToast("Pengajuan berhasil dibatalkan.");
      setSelectedLoan(null);
      await loadSummary();
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Gagal membatalkan pengajuan.",
        "error"
      );
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner (#071B2B) */}
      <section className="relative overflow-hidden rounded-2xl bg-[#071B2B] px-6 sm:px-9 py-8 sm:py-10 text-white">
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center rounded-full bg-[#167D8D]/25 border border-[#167D8D]/40 px-3 py-1 text-[11px] font-semibold tracking-[0.06em] uppercase text-[#B9E4E8]">
            {formatHeroDate()}
          </span>

          <h1 className="mt-4 text-3xl sm:text-[36px] font-bold tracking-[-0.02em] leading-tight">
            Selamat datang, {getFirstName(user?.full_name)}.
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#B9E4E8]/85">
            Ajukan peminjaman baru atau pantau status pengajuan Anda.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/borrow/document"
              className="inline-flex items-center gap-2 rounded-lg bg-[#167D8D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#116471] transition-colors"
            >
              <span>Pinjam dokumen</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/borrow/item"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#071B2B] hover:bg-[#B9E4E8]/30 hover:text-white transition-colors"
            >
              <span>Pinjam barang</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Lightweight Isometric SVG Illustration (Above the fold, no lazy-load) */}
        <svg
          className="hidden md:block absolute right-6 lg:right-12 top-1/2 -translate-y-1/2 w-60 lg:w-72 h-auto opacity-90 pointer-events-none"
          viewBox="0 0 280 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M140 16L256 76L140 136L24 76L140 16Z"
            stroke="#167D8D"
            strokeWidth="1.2"
            strokeOpacity="0.6"
          />
          <path
            d="M140 34L256 94L140 154L24 94L140 34Z"
            stroke="#167D8D"
            strokeWidth="1.2"
            strokeOpacity="0.45"
          />
          <path
            d="M140 52L256 112L140 172L24 112L140 52Z"
            stroke="#167D8D"
            strokeWidth="1.2"
            strokeOpacity="0.3"
          />
          <path
            d="M140 46L188 70L140 94L92 70L140 46Z"
            fill="#167D8D"
            fillOpacity="0.38"
            stroke="#B9E4E8"
            strokeWidth="1.4"
          />
          <path
            d="M92 70L140 94V136L92 112V70Z"
            fill="#167D8D"
            fillOpacity="0.28"
            stroke="#B9E4E8"
            strokeWidth="1.4"
          />
          <path
            d="M188 70L140 94V136L188 112V70Z"
            fill="#0D3A4D"
            fillOpacity="0.85"
            stroke="#B9E4E8"
            strokeWidth="1.4"
          />
          <path d="M116 58L164 82" stroke="#B9E4E8" strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M150 112L174 100" stroke="#B9E4E8" strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M150 120L166 112" stroke="#B9E4E8" strokeWidth="1.2" strokeOpacity="0.5" />
          <circle cx="218" cy="54" r="3" fill="#B9E4E8" />
          <circle cx="62" cy="116" r="2.5" fill="#167D8D" />
        </svg>
      </section>

      {loading ? (
        <>
          <KpiGridSkeleton count={3} />
          <TableSkeleton rows={5} />
        </>
      ) : error ? (
        <div className="rounded-xl border border-[#FECACA] bg-white p-6 flex items-start gap-3 text-sm text-[#B91C1C]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      ) : (
        summary && (
          <>
            {/* 3 KPI Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                {
                  label: "Menunggu persetujuan",
                  value: String(summary.pending_count).padStart(2, "0"),
                  caption: "Sedang ditinjau oleh admin",
                  icon: Clock,
                },
                {
                  label: "Sedang dipinjam",
                  value: String(summary.active_count).padStart(2, "0"),
                  caption: "Dokumen dan barang aktif",
                  icon: Box,
                },
                {
                  label: "Selesai",
                  value: String(summary.completed_count).padStart(2, "0"),
                  caption: "Sudah dikembalikan",
                  icon: Check,
                },
              ].map((card) => (
                <div
                  key={card.label}
                  className="rounded-xl border border-[#DDE3E7] bg-white p-6"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-medium text-[#64748B]">
                      {card.label}
                    </p>
                    <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center shrink-0">
                      <card.icon className="w-5 h-5" strokeWidth={1.75} />
                    </div>
                  </div>
                  <p className="mt-4 text-[32px] font-bold tracking-tight text-[#071B2B]">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">{card.caption}</p>
                </div>
              ))}
            </section>

            {/* Recent Loans Table */}
            <section className="rounded-xl border border-[#DDE3E7] bg-white overflow-hidden">
              <div className="px-6 pt-6 pb-4">
                <h2 className="text-lg font-bold text-[#071B2B]">
                  Peminjaman terbaru
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Status lima pengajuan terakhir Anda. Klik baris untuk melihat
                  detail atau alasan penolakan.
                </p>
              </div>

              {summary.recent_loans.length === 0 ? (
                <div className="px-6 py-12 text-center border-t border-[#DDE3E7]">
                  <p className="text-sm font-semibold text-[#071B2B]">
                    Belum ada pengajuan peminjaman
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">
                    Mulai dengan menekan tombol Pinjam dokumen atau Pinjam
                    barang di atas.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto border-t border-[#DDE3E7]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#DDE3E7] text-xs font-medium text-[#64748B]">
                        <th className="py-3 pl-6 pr-3">Peminjaman</th>
                        <th className="py-3 px-3">Jenis</th>
                        <th className="py-3 px-3 whitespace-nowrap">
                          Tanggal pengajuan
                        </th>
                        <th className="py-3 pl-3 pr-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDE3E7]">
                      {summary.recent_loans.map((loan) => (
                        <tr
                          key={loan.id}
                          onClick={() => setSelectedLoan(loan)}
                          className="cursor-pointer hover:bg-[#B9E4E8]/15 transition-colors"
                        >
                          <td className="py-4 pl-6 pr-3">
                            <div className="flex items-center gap-3">
                              {loan.asset_type === "document" ? (
                                <FileText
                                  className="w-[18px] h-[18px] text-[#167D8D] shrink-0"
                                  strokeWidth={1.75}
                                />
                              ) : (
                                <Box
                                  className="w-[18px] h-[18px] text-[#167D8D] shrink-0"
                                  strokeWidth={1.75}
                                />
                              )}
                              <span className="text-sm font-semibold text-[#071B2B]">
                                {loan.asset_name}
                              </span>
                            </div>
                          </td>
                          <td className="py-4 px-3 text-sm text-[#64748B]">
                            {loan.asset_type === "document"
                              ? "Dokumen"
                              : "Barang"}
                          </td>
                          <td className="py-4 px-3 text-sm text-[#64748B] whitespace-nowrap">
                            {formatShortDate(loan.created_at)}
                          </td>
                          <td className="py-4 pl-3 pr-6">
                            <StatusBadge status={loan.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )
      )}

      <LoanDetailModal
        loan={selectedLoan}
        onClose={() => setSelectedLoan(null)}
        onCancel={handleCancel}
        cancelling={cancelling}
      />
    </div>
  );
}

export default function EmployeeDashboardPage() {
  return (
    <RoleGuard allowedRole="employee">
      <AppShell role="employee" breadcrumb="Beranda">
        <EmployeeDashboardContent />
      </AppShell>
    </RoleGuard>
  );
}
