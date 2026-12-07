import { formatDateTime } from "@/lib/dates";
import type { RequestEvent } from "@/lib/types";

interface RequestTimelineProps {
  events: RequestEvent[];
  /** Hide staff names on the public page; show them in staff areas. */
  showActors?: boolean;
}

const TEXT: Record<RequestEvent["action"], string> = {
  submitted: "Request submitted",
  approved: "Approved by the Equipment Coordinator",
  denied: "Denied by the Equipment Coordinator",
  checked_out: "Picked up from the Equipment Depot",
  returned: "Returned to the Equipment Depot",
  cancelled: "Cancelled",
  note: "Note added",
};

const DOT: Record<RequestEvent["action"], string> = {
  submitted: "bg-amber-500",
  approved: "bg-sky-500",
  denied: "bg-red-500",
  checked_out: "bg-indigo-500",
  returned: "bg-emerald-500",
  cancelled: "bg-slate-400",
  note: "bg-slate-400",
};

export default function RequestTimeline({ events, showActors = false }: RequestTimelineProps) {
  if (events.length === 0) return <p className="text-sm text-slate-500">No history recorded yet.</p>;
  return (
    <ol className="relative ml-2 border-l border-slate-200">
      {events.map((e) => (
        <li key={e.id} className="mb-4 ml-5 last:mb-0">
          <span className={`absolute -left-[7px] mt-1.5 h-3.5 w-3.5 rounded-full ring-4 ring-white ${DOT[e.action]}`} />
          <p className="text-sm font-semibold text-slate-800">{TEXT[e.action]}</p>
          <p className="text-xs text-slate-500">
            {formatDateTime(e.createdAt)}
            {showActors && <> &middot; {e.actor}</>}
          </p>
          {e.note && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">“{e.note}”</p>}
        </li>
      ))}
    </ol>
  );
}
