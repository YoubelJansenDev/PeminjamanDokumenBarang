import type { Asset, LoanStatus } from "@/types";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const MONTHS_LONG = [
  "JANUARI",
  "FEBRUARI",
  "MARET",
  "APRIL",
  "MEI",
  "JUNI",
  "JULI",
  "AGUSTUS",
  "SEPTEMBER",
  "OKTOBER",
  "NOVEMBER",
  "DESEMBER",
];

const DAYS_LONG = [
  "MINGGU",
  "SENIN",
  "SELASA",
  "RABU",
  "KAMIS",
  "JUMAT",
  "SABTU",
];

export function formatShortDate(input: string): string {
  if (!input) return "-";
  const datePart = input.slice(0, 10);
  const parts = datePart.split("-");
  if (parts.length !== 3) return input;
  const year = parts[0];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(monthIdx) || Number.isNaN(day) || !MONTHS_SHORT[monthIdx]) {
    return input;
  }
  return `${day} ${MONTHS_SHORT[monthIdx]} ${year}`;
}

export function formatHeroDate(date: Date = new Date()): string {
  const dayName = DAYS_LONG[date.getDay()];
  const dayNum = date.getDate();
  const monthName = MONTHS_LONG[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${dayNum} ${monthName} ${year}`;
}

export function formatTodayInput(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function formatPlusDaysInput(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const LOAN_STATUS_META: Record<
  LoanStatus,
  { label: string; bg: string; text: string }
> = {
  pending: { label: "Menunggu", bg: "bg-[#FEF3C7]", text: "text-[#92400E]" },
  approved: { label: "Disetujui", bg: "bg-[#DCFCE7]", text: "text-[#166534]" },
  borrowed: { label: "Dipinjam", bg: "bg-[#E0F2F4]", text: "text-[#167D8D]" },
  completed: { label: "Selesai", bg: "bg-[#DCFCE7]", text: "text-[#166534]" },
  rejected: { label: "Ditolak", bg: "bg-[#FEE2E2]", text: "text-[#B91C1C]" },
  cancelled: { label: "Dibatalkan", bg: "bg-[#F1F5F9]", text: "text-[#64748B]" },
};

export function getStockBadge(asset: Pick<Asset, "available_quantity" | "low_stock_threshold">) {
  if (asset.available_quantity <= 0) {
    return {
      label: "Habis",
      bg: "bg-[#FEF3C7]",
      text: "text-[#92400E]",
      countColor: "text-[#B91C1C]",
    };
  }
  if (asset.available_quantity <= asset.low_stock_threshold) {
    return {
      label: "Stok rendah",
      bg: "bg-[#FEF3C7]",
      text: "text-[#92400E]",
      countColor: "text-[#167D8D]",
    };
  }
  return {
    label: "Tersedia",
    bg: "bg-[#DCFCE7]",
    text: "text-[#166534]",
    countColor: "text-[#167D8D]",
  };
}

export function getFirstName(fullName?: string): string {
  if (!fullName) return "Pengguna";
  return fullName.trim().split(/\s+/)[0] || fullName;
}
