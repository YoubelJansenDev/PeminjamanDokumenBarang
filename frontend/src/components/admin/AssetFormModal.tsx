"use client";

import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Asset, AssetType } from "@/types";

interface AssetFormModalProps {
  open: boolean;
  editing: Asset | null;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>, editingId?: string) => Promise<void>;
}

export function AssetFormModal({
  open,
  editing,
  onClose,
  onSave,
}: AssetFormModalProps) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [assetType, setAssetType] = useState<AssetType>("document");
  const [category, setCategory] = useState("");
  const [pickupLocation, setPickupLocation] = useState("Ruang Arsip · Lantai 2");
  const [totalQuantity, setTotalQuantity] = useState(1);
  const [lowStockThreshold, setLowStockThreshold] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setCode(editing.code);
      setName(editing.name);
      setAssetType(editing.asset_type);
      setCategory(editing.category);
      setPickupLocation(editing.pickup_location);
      setTotalQuantity(editing.total_quantity);
      setLowStockThreshold(editing.low_stock_threshold);
    } else {
      setCode("");
      setName("");
      setAssetType("document");
      setCategory("");
      setPickupLocation("Ruang Arsip · Lantai 2");
      setTotalQuantity(1);
      setLowStockThreshold(1);
    }
    setError("");
  }, [open, editing]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      if (editing) {
        await onSave(
          {
            name: name.trim(),
            category: category.trim(),
            pickup_location: pickupLocation.trim(),
            total_quantity: Number(totalQuantity),
            low_stock_threshold: Number(lowStockThreshold),
          },
          editing.id
        );
      } else {
        await onSave({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          asset_type: assetType,
          category: category.trim(),
          pickup_location: pickupLocation.trim(),
          total_quantity: Number(totalQuantity),
          low_stock_threshold: Number(lowStockThreshold),
        });
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan aset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071B2B]/55">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-[480px] rounded-2xl bg-white p-6 shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#071B2B]">
            {editing ? "Perbarui aset" : "Tambah aset baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#EEEEEE]"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-lg border border-[#FECACA] bg-[#FEE2E2]/50 px-3.5 py-2.5 text-xs text-[#B91C1C]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {!editing && (
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#071B2B]">
                  Jenis aset *
                </label>
                <select
                  value={assetType}
                  onChange={(e) => {
                    const next = e.target.value as AssetType;
                    setAssetType(next);
                    setPickupLocation(
                      next === "document"
                        ? "Ruang Arsip · Lantai 2"
                        : "Meja GA · Lantai 1"
                    );
                  }}
                  className="w-full h-10 rounded-lg border border-[#DDE3E7] bg-white px-3 text-sm focus:outline-none focus:border-[#167D8D]"
                >
                  <option value="document">Dokumen</option>
                  <option value="item">Barang</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#071B2B]">
                  Kode aset *
                </label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={assetType === "document" ? "DOC-040" : "BRG-060"}
                  required
                  minLength={3}
                  maxLength={32}
                  className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs font-semibold text-[#071B2B]">
              Nama aset *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
              maxLength={200}
              className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#071B2B]">
                Kategori *
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
                placeholder="Contoh: Elektronik"
                className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#071B2B]">
                Lokasi pengambilan *
              </label>
              <input
                type="text"
                value={pickupLocation}
                onChange={(e) => setPickupLocation(e.target.value)}
                required
                className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#071B2B]">
                Total stok *
              </label>
              <input
                type="number"
                min={0}
                value={totalQuantity}
                onChange={(e) => setTotalQuantity(Number(e.target.value))}
                required
                className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-[#071B2B]">
                Batas stok rendah
              </label>
              <input
                type="number"
                min={0}
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                required
                className="w-full h-10 rounded-lg border border-[#DDE3E7] px-3 text-sm focus:outline-none focus:border-[#167D8D]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#DDE3E7] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#DDE3E7] bg-white px-4 py-2 text-sm font-semibold text-[#071B2B] hover:bg-[#EEEEEE]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#167D8D] px-4 py-2 text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-50"
            >
              {submitting ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
