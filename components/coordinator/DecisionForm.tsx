"use client";

import { useActionState, useState } from "react";
import { decideRequestAction } from "@/app/actions/coordinator";
import type { ActionResult } from "@/lib/types";

interface DecisionFormProps {
  requestId: number;
  /** True when the conflict check found a problem; approving then needs an explicit acknowledgement. */
  requiresAcknowledgement: boolean;
}

const QUICK_REASONS = [
  "No stock - all units already booked for those dates.",
  "Item is out for maintenance during those dates.",
  "Loan period too long - please split into shorter bookings.",
  "Department has reached its share of this item for the period.",
];

const INITIAL: ActionResult<"reason" | "acknowledge"> = { ok: false };

/** The Coordinator's explicit approve / deny controls. Nothing here happens automatically. */
export default function DecisionForm({ requestId, requiresAcknowledgement }: DecisionFormProps) {
  const [state, action, pending] = useActionState(decideRequestAction, INITIAL);
  const [reason, setReason] = useState("");

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="requestId" value={requestId} />

      {state.message && (
        <div
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}
        >
          {state.message}
        </div>
      )}

      <div>
        <label htmlFor="reason" className="label">
          Note to requester <span className="font-normal text-slate-500">(optional to approve, required to deny)</span>
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={3}
          className={`input ${state.fieldErrors?.reason ? "input-error" : ""}`}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Approved - please pick up after 9am."
        />
        {state.fieldErrors?.reason && <p className="field-error">{state.fieldErrors.reason}</p>}
        <div className="mt-2 flex flex-wrap gap-1">
          {QUICK_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className="rounded-full border border-slate-300 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-100"
            >
              {r.split(" - ")[0].split(".")[0]}
            </button>
          ))}
        </div>
      </div>

      {requiresAcknowledgement && (
        <div>
          <label className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <input type="checkbox" name="acknowledge" className="mt-0.5 h-4 w-4" />
            <span>I&apos;ve reviewed the warning above and still want to approve this request.</span>
          </label>
          {state.fieldErrors?.acknowledge && <p className="field-error">{state.fieldErrors.acknowledge}</p>}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button type="submit" name="decision" value="approve" className="btn-success" disabled={pending}>
          {pending ? "Saving…" : "Approve request"}
        </button>
        <button type="submit" name="decision" value="deny" className="btn-danger" disabled={pending}>
          {pending ? "Saving…" : "Deny request"}
        </button>
      </div>
    </form>
  );
}
