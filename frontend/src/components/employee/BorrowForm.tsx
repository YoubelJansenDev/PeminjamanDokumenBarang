"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  Box,
  Info,
  ArrowRight,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { apiRequest, ApiError } from "@/lib/api";
import {
  formatPlusDaysInput,
  formatTodayInput,
  getStockBadge,
} from "@/lib/format";
import { BorrowFormSkeleton } from "@/components/ui/Skeletons";
import { useToast } from "@/components/ui/Toast";
import type { ApiResponse, Asset, AssetType } from "@/types";

interface BorrowFormProps {
  assetType: AssetType;
}

export function BorrowForm({ assetType }: BorrowFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const isDoc = assetType === "document";
  const pageTitle = isDoc ? "Pinjam dokumen" : "Pinjam barang";
  const pageSubtitle = isDoc
    ? "Isi informasi peminjaman dokumen untuk ditinjau oleh admin inventaris."
    : "Isi informasi peminjaman barang untuk ditinjau oleh admin inventaris.";
  const selectLabel = isDoc ? "Pilih dokumen" : "Pilih barang";
  const qtyLabel = isDoc ? "Jumlah salinan" : "Jumlah unit";
  const unitHint = isDoc
    ? "Jumlah salinan yang bisa dipinjam saat ini."
    : "Jumlah unit yang bisa dipinjam saat ini.";
  const purposePlaceholder = isDoc
    ? "Referensi untuk pemeriksaan dokumen pengadaan kuartal IV."
    : "Presentasi evaluasi operasional akhir tahun di dua ruang rapat.";

  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [assetId, setAssetId] = useState("");
  const [borrowDate, setBorrowDate] = useState(() => formatTodayInput());
  const [returnDate, setReturnDate] = useState(() =>
    formatPlusDaysInput(isDoc ? 6 : 1)
  );
  const [quantity, setQuantity] = useState(1);
  const [purpose, setPurpose] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiRequest<ApiResponse<Asset[]>>(
          `/assets?type=${assetType}&limit=50`
        );
        if (!active) return;
        setAssets(res.data);
        if (res.data.length > 0) {
          setAssetId(res.data[0].id);
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat daftar aset."
        );
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [assetType]);

  const selectedAsset = assets.find((a) => a.id === assetId) || null;
  const stockBadge = selectedAsset ? getStockBadge(selectedAsset) : null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!selectedAsset) {
      setFormError(`Silakan pilih ${isDoc ? "dokumen" : "barang"} terlebih dahulu.`);
      return;
    }
    if (selectedAsset.available_quantity <= 0) {
      setFormError("Stok aset ini sedang habis dan tidak dapat diajukan.");
      return;
    }
    if (quantity < 1 || quantity > selectedAsset.available_quantity) {
      setFormError(
        `Jumlah maksimal yang dapat dipinjam saat ini adalah ${selectedAsset.available_quantity} ${selectedAsset.unit_label}.`
      );
      return;
    }
    if (returnDate < borrowDate) {
      setFormError("Tanggal kembali harus sama dengan atau setelah tanggal pinjam.");
      return;
    }
    if (purpose.trim().length < 5) {
      setFormError("Keperluan wajib diisi minimal 5 karakter.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest("/loans", {
        method: "POST",
        body: {
          asset_id: selectedAsset.id,
          quantity: Number(quantity),
          borrow_date: borrowDate,
          return_date: returnDate,
          purpose: purpose.trim(),
        },
      });
      showToast("Pengajuan peminjaman berhasil dikirim dan menunggu persetujuan.");
      router.push("/dashboard");
    } catch (err) {
      setFormError(
        err instanceof ApiError
          ? err.message
          : "Gagal mengirim pengajuan. Silakan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-[11px] font-semibold tracking-[0.06em] uppercase text-[#167D8D]">
          PENGAJUAN BARU
        </p>
        <h1 className="mt-1 text-2xl sm:text-[32px] font-bold tracking-[-0.02em] text-[#071B2B]">
          {pageTitle}
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">{pageSubtitle}</p>
      </div>

      {loading ? (
        <BorrowFormSkeleton />
      ) : loadError ? (
        <div className="rounded-xl border border-[#FECACA] bg-white p-6 flex items-start gap-3 text-sm text-[#B91C1C]">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p>{loadError}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form Card */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 rounded-xl border border-[#DDE3E7] bg-white p-6 sm:p-7 space-y-5"
          >
            <div className="border-b border-[#DDE3E7] pb-4">
              <h2 className="text-lg font-bold text-[#071B2B]">
                Detail peminjaman
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Kolom bertanda * wajib diisi.
              </p>
            </div>

            {formError && (
              <div className="rounded-lg border border-[#FECACA] bg-[#FEE2E2]/50 px-4 py-3 flex items-start gap-2.5 text-sm text-[#B91C1C]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {/* Select Asset */}
            <div className="space-y-1.5">
              <label
                htmlFor="asset-select"
                className="block text-sm font-semibold text-[#071B2B]"
              >
                {selectLabel} *
              </label>
              <select
                id="asset-select"
                value={assetId}
                onChange={(e) => {
                  setAssetId(e.target.value);
                  setQuantity(1);
                }}
                required
                className="w-full h-[42px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
              >
                {assets.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name}
                    {asset.available_quantity === 0 ? " (Habis)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="borrow-date"
                  className="block text-sm font-semibold text-[#071B2B]"
                >
                  Tanggal pinjam *
                </label>
                <input
                  id="borrow-date"
                  type="date"
                  value={borrowDate}
                  min={formatTodayInput()}
                  onChange={(e) => setBorrowDate(e.target.value)}
                  required
                  className="w-full h-[42px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                />
              </div>
              <div className="space-y-1.5">
                <label
                  htmlFor="return-date"
                  className="block text-sm font-semibold text-[#071B2B]"
                >
                  Tanggal kembali *
                </label>
                <input
                  id="return-date"
                  type="date"
                  value={returnDate}
                  min={borrowDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  required
                  className="w-full h-[42px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                />
              </div>
            </div>

            {/* Quantity */}
            <div className="space-y-1.5">
              <label
                htmlFor="quantity"
                className="block text-sm font-semibold text-[#071B2B]"
              >
                {qtyLabel} *
              </label>
              <input
                id="quantity"
                type="number"
                min={1}
                max={Math.max(1, selectedAsset?.available_quantity || 1)}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
                className="w-full h-[42px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
              />
            </div>

            {/* Purpose */}
            <div className="space-y-1.5">
              <label
                htmlFor="purpose"
                className="block text-sm font-semibold text-[#071B2B]"
              >
                Keperluan *
              </label>
              <textarea
                id="purpose"
                rows={4}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={purposePlaceholder}
                required
                minLength={5}
                maxLength={1000}
                className="w-full rounded-lg border border-[#DDE3E7] bg-white px-3.5 py-2.5 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20 resize-y"
              />
            </div>

            {/* Pickup info banner */}
            {selectedAsset && (
              <div className="rounded-lg bg-[#B9E4E8]/28 border border-[#B9E4E8] px-3.5 py-3 flex items-center gap-2.5 text-sm text-[#167D8D]">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  Ambil {isDoc ? "dokumen" : "barang"} di{" "}
                  <strong>{selectedAsset.pickup_location}</strong> setelah
                  pengajuan disetujui.
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 border-t border-[#DDE3E7] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="rounded-lg border border-[#DDE3E7] bg-white px-4 py-2.5 text-sm font-semibold text-[#071B2B] hover:bg-[#EEEEEE] transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting || !selectedAsset || selectedAsset.available_quantity <= 0}
                className="inline-flex items-center gap-2 rounded-lg bg-[#167D8D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <span>{submitting ? "Mengirim..." : "Kirim pengajuan"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>

          {/* Right Info Sidebar */}
          <div className="lg:col-span-4 space-y-4">
            {/* Live availability card */}
            <div className="rounded-xl border border-[#DDE3E7] bg-white p-6">
              <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center mb-4">
                {isDoc ? (
                  <FileText className="w-[18px] h-[18px]" strokeWidth={1.75} />
                ) : (
                  <Box className="w-[18px] h-[18px]" strokeWidth={1.75} />
                )}
              </div>

              <h3 className="text-base font-bold text-[#071B2B]">
                Ketersediaan saat ini
              </h3>

              {selectedAsset && stockBadge ? (
                <>
                  <p className="mt-2 text-sm font-semibold text-[#071B2B]">
                    {selectedAsset.name}
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    {selectedAsset.code} · {selectedAsset.category}
                  </p>

                  <div className="mt-5 flex items-center justify-between gap-2">
                    <p className="text-[28px] font-bold tracking-tight text-[#071B2B]">
                      {selectedAsset.available_quantity}{" "}
                      <span className="text-[#64748B] font-semibold">
                        / {selectedAsset.total_quantity}
                      </span>
                    </p>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${stockBadge.bg} ${stockBadge.text}`}
                    >
                      {stockBadge.label}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#64748B]">{unitHint}</p>
                </>
              ) : (
                <p className="mt-2 text-sm text-[#64748B]">
                  Pilih aset untuk melihat stok.
                </p>
              )}
            </div>

            {/* Process steps card */}
            <div className="rounded-xl border border-[#DDE3E7] bg-white p-6">
              <h3 className="text-sm font-bold text-[#071B2B] mb-3">
                Setelah pengajuan dikirim
              </h3>
              <ul className="space-y-2.5 text-xs text-[#64748B]">
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3.5 h-3.5 text-[#167D8D] shrink-0 mt-0.5" />
                  <span>Admin meninjau permintaan Anda.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3.5 h-3.5 text-[#167D8D] shrink-0 mt-0.5" />
                  <span>Anda dapat memantau status di Beranda.</span>
                </li>
                <li className="flex items-start gap-2">
                  <ChevronRight className="w-3.5 h-3.5 text-[#167D8D] shrink-0 mt-0.5" />
                  <span>Jika disetujui, ambil pada tanggal pinjam.</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
