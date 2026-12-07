"use client";

import { useState } from "react";
import { cancelRequestAction } from "@/app/actions/coordinator";
import type { ActionResult } from "@/lib/types";

interface CancelRequestFormProps {
  requestId: number;
}

/** Lets the Coordinator cancel a pending/approved booking (e.g. never picked up). Collapsed by default. */
export default function CancelRequestForm({ requestId }: CancelRequestFormProps) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<ActionResult>({ ok: false });
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const formData = new FormData(e.currentTarget);
    const response = await cancelRequestAction(formData);
    setState(response);
    setPending(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        className="text-sm font-medium text-slate-500 underline hover:text-red-700"
        onClick={() => setOpen(true)}
      >
        Cancel this booking…
      </button>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 rounded-lg border border-slate-200 p-3">
      <input type="hidden" name="requestId" value={requestId} />
      <label htmlFor="cancel-reason" className="label">Reason for cancelling</label>
      <input
        id="cancel-reason"
        name="reason"
        className={`input ${state.fieldErrors?.reason ? "input-error" : ""}`}
        placeholder="e.g. Requester no longer needs it / not picked up"
      />
      {state.fieldErrors?.reason && <p className="field-error">{state.fieldErrors.reason}</p>}
      {state.message && <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
      <div className="flex gap-2">
        <button type="submit" className="btn-danger" disabled={pending}>
          {pending ? "Cancelling…" : "Cancel booking"}
        </button>
        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
          Keep it
        </button>
      </div>
    </form>
  );
}
