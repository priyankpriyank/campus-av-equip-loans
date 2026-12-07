import type { LoanStatus } from "@/lib/types";

/** Props for the coloured status pill used on every page that shows a request. */
interface StatusBadgeProps {
  status: LoanStatus;
  /** Checked out and past the return date (derived, not stored). */
  overdue?: boolean;
  /** Returned after the agreed date. */
  returnedLate?: boolean;
  size?: "sm" | "lg";
}

const LABELS: Record<LoanStatus, string> = {
  pending: "Pending review",
  approved: "Approved – awaiting pickup",
  denied: "Denied",
  checked_out: "Checked out",
  returned: "Returned",
  cancelled: "Cancelled",
};

const COLOURS: Record<LoanStatus, string> = {
  pending: "bg-amber-100 text-amber-800 ring-amber-300",
  approved: "bg-sky-100 text-sky-800 ring-sky-300",
  denied: "bg-red-100 text-red-800 ring-red-300",
  checked_out: "bg-indigo-100 text-indigo-800 ring-indigo-300",
  returned: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  cancelled: "bg-slate-100 text-slate-700 ring-slate-300",
};

export function statusLabel(status: LoanStatus): string {
  return LABELS[status];
}

export default function StatusBadge({ status, overdue = false, returnedLate = false, size = "sm" }: StatusBadgeProps) {
  const sizing = size === "lg" ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs";
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${sizing} ${COLOURS[status]}`}>
        {LABELS[status]}
      </span>
      {overdue && (
        <span className={`inline-flex items-center rounded-full bg-red-600 font-semibold text-white ${sizing}`}>
          Overdue
        </span>
      )}
      {returnedLate && (
        <span className={`inline-flex items-center rounded-full bg-orange-100 font-semibold text-orange-800 ring-1 ring-inset ring-orange-300 ${sizing}`}>
          Returned late
        </span>
      )}
    </span>
  );
}
