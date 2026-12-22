import { LOAN_STATUS_META } from "@/lib/format";
import type { LoanStatus } from "@/types";

export function StatusBadge({ status }: { status: LoanStatus }) {
  const meta = LOAN_STATUS_META[status] || LOAN_STATUS_META.pending;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ${meta.bg} ${meta.text}`}
    >
      {meta.label}
    </span>
  );
}
