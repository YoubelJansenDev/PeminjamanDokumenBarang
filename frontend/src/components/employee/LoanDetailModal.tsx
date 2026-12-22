"use client";

import { useEffect } from "react";
import { X, AlertCircle, MapPin } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatShortDate } from "@/lib/format";
import type { LoanRequest } from "@/types";

interface LoanDetailModalProps {
  loan: LoanRequest | null;
  onClose: () => void;
  onCancel?: (loan: LoanRequest) => void;
  cancelling?: boolean;
}

export function LoanDetailModal({
  loan,
  onClose,
  onCancel,
  cancelling = false,
}: LoanDetailModalProps) {
  useEffect(() => {
    if (!loan) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [loan, onClose]);

  if (!loan) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071B2B]/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="loan-detail-title"
        className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-xl border border-[#DDE3E7] space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-flex items-center rounded-full bg-[#B9E4E8]/35 px-2.5 py-0.5 text-xs font-semibold text-[#167D8D]">
                {loan.request_code}
              </span>
              <StatusBadge status={loan.status} />
            </div>
            <h2 id="loan-detail-title" className="text-xl font-bold text-[#071B2B]">
              {loan.asset_name}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              {loan.asset_code} · {loan.asset_category}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#EEEEEE]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-[#DDE3E7] pt-4 text-sm">
          <div>
            <p className="text-xs text-[#64748B]">Jenis</p>
            <p className="font-semibold text-[#071B2B] mt-0.5">
              {loan.asset_type === "document" ? "Dokumen" : "Barang"}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Jumlah diminta</p>
            <p className="font-semibold text-[#071B2B] mt-0.5">
              {loan.quantity} {loan.unit_label}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Tanggal pinjam</p>
            <p className="font-semibold text-[#071B2B] mt-0.5">
              {formatShortDate(loan.borrow_date)}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Tanggal kembali</p>
            <p className="font-semibold text-[#071B2B] mt-0.5">
              {formatShortDate(loan.return_date)}
            </p>
          </div>
        </div>

        <div>
          <p className="text-xs text-[#64748B]">Keperluan</p>
          <p className="text-sm text-[#071B2B] mt-1 leading-relaxed">
            {loan.purpose}
          </p>
        </div>

        {loan.status === "approved" && (
          <div className="rounded-lg bg-[#B9E4E8]/28 border border-[#B9E4E8] px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#167D8D]">
            <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Pengajuan disetujui. Silakan ambil di{" "}
              <strong>{loan.pickup_location}</strong> pada tanggal pinjam.
            </span>
          </div>
        )}

        {loan.status === "rejected" && loan.rejection_reason && (
          <div className="rounded-lg bg-[#FEE2E2]/60 border border-[#FECACA] px-3.5 py-3 flex items-start gap-2.5 text-sm text-[#B91C1C]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold">Alasan penolakan</p>
              <p className="mt-0.5 text-xs leading-relaxed">
                {loan.rejection_reason}
              </p>
            </div>
          </div>
        )}

        <div className="pt-3 border-t border-[#DDE3E7] flex items-center justify-end gap-2.5">
          {loan.status === "pending" && onCancel && (
            <button
              type="button"
              disabled={cancelling}
              onClick={() => onCancel(loan)}
              className="rounded-lg border border-[#FECACA] bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] disabled:opacity-50 transition-colors"
            >
              {cancelling ? "Membatalkan..." : "Batalkan pengajuan"}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#DDE3E7] bg-white px-4 py-2 text-sm font-semibold text-[#071B2B] hover:bg-[#EEEEEE] transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
