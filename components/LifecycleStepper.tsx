import type { LoanStatus } from "@/lib/types";

interface LifecycleStepperProps {
  status: LoanStatus;
}

const STEPS = ["Submitted", "Approved", "Picked up", "Returned"] as const;

/** Visual progress bar of the request lifecycle: Submitted → Approved → Picked up → Returned. */
export default function LifecycleStepper({ status }: LifecycleStepperProps) {
  const reached: Record<LoanStatus, number> = {
    pending: 0,
    approved: 1,
    checked_out: 2,
    returned: 3,
    denied: 0,
    cancelled: 0,
  };
  const current = reached[status];
  const stopped = status === "denied" || status === "cancelled";

  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((label, i) => {
        const done = i <= current && !(stopped && i > 0);
        const isStopPoint = stopped && i === 1;
        return (
          <li key={label} className="flex flex-col items-center gap-1 text-center">
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                isStopPoint
                  ? "bg-red-600 text-white"
                  : done
                    ? "bg-brand text-white"
                    : "bg-slate-200 text-slate-500"
              }`}
            >
              {isStopPoint ? "✕" : done ? "✓" : i + 1}
            </span>
            <span className={`text-xs font-medium ${done || isStopPoint ? "text-slate-800" : "text-slate-400"}`}>
              {isStopPoint ? (status === "denied" ? "Denied" : "Cancelled") : label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
