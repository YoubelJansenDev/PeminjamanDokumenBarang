"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { LoanRequest } from "@/types";

interface RejectModalProps {
  loan: LoanRequest | null;
  submitting: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export function RejectModal({
  loan,
  submitting,
  onClose,
  onConfirm,
}: RejectModalProps) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!loan) return;
    setReason("");
    setError("");
    const timer = setTimeout(() => textareaRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [loan, onClose, submitting]);

  if (!loan) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError("Alasan penolakan wajib diisi minimal 5 karakter.");
      return;
    }
    setError("");
    await onConfirm(trimmed);
  }

  const placeholder =
    loan.asset_type === "document"
      ? "Contoh: Salinan sedang diaudit oleh tim keuangan pusat."
      : "Contoh: Proyektor dialokasikan untuk rapat perusahaan pada tanggal tersebut.";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071B2B]/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reject-modal-title"
        className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between">
          <div className="w-10 h-10 rounded-lg bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center">
            <X className="w-5 h-5" strokeWidth={2} />
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Tutup modal"
            className="p-1 rounded-lg text-[#64748B] hover:bg-[#EEEEEE]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <h2
          id="reject-modal-title"
          className="mt-4 text-2xl font-bold text-[#071B2B] tracking-tight"
        >
          Tolak permintaan
        </h2>
        <p className="mt-1 text-sm text-[#64748B]">
          Jelaskan alasan penolakan kepada pemohon.
        </p>

        <div className="mt-4 rounded-xl border border-[#DDE3E7] bg-[#F8FAFB] px-4 py-3">
          <p className="text-xs text-[#64748B]">
            {loan.request_code} · {loan.user_name}
          </p>
          <p className="text-sm font-bold text-[#071B2B] mt-0.5">
            {loan.asset_name}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-2">
          <label
            htmlFor="rejection-reason"
            className="block text-sm font-semibold text-[#071B2B]"
          >
            Alasan penolakan *
          </label>
          <textarea
            ref={textareaRef}
            id="rejection-reason"
            rows={4}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError("");
            }}
            placeholder={placeholder}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 ${
              error
                ? "border-[#B91C1C] focus:border-[#B91C1C] focus:ring-[#B91C1C]/20"
                : "border-[#DDE3E7] focus:border-[#167D8D] focus:ring-[#167D8D]/20"
            }`}
          />
          {error ? (
            <p className="text-xs text-[#B91C1C]">{error}</p>
          ) : (
            <p className="text-xs text-[#64748B]">
              Alasan ini akan terlihat oleh pemohon.
            </p>
          )}

          <div className="pt-4 mt-4 border-t border-[#DDE3E7] flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-[#DDE3E7] bg-white px-4 py-2 text-sm font-semibold text-[#071B2B] hover:bg-[#EEEEEE] transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#B91C1C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#991B1B] disabled:opacity-50 transition-colors"
            >
              {submitting ? "Memproses..." : "Tolak permintaan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
