"use client";

import { useState } from "react";
import { checkOutAction, returnAction } from "@/app/actions/depot";
import type { ActionResult } from "@/lib/types";

interface DepotActionFormProps {
  requestId: number;
  kind: "checkout" | "return";
  /** Booking's return date has already passed (pickup needs an extra confirmation). */
  datesPassed?: boolean;
  /** Pickup is earlier than the booking's start date (just a warning). */
  early?: boolean;
}

/** Pickup / return controls on the Depot desk. */
export default function DepotActionForm({ requestId, kind, datesPassed = false, early = false }: DepotActionFormProps) {
  const [state, setState] = useState<ActionResult>({ ok: false });
  const [pending, setPending] = useState(false);
  const isCheckout = kind === "checkout";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const formData = new FormData(e.currentTarget);
    const response = isCheckout ? await checkOutAction(formData) : await returnAction(formData);
    setState(response);
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-w-56 flex-col gap-2">
      <input type="hidden" name="requestId" value={requestId} />
      <input
        name="note"
        className={`input py-1.5 text-xs ${state.fieldErrors?.note ? "input-error" : ""}`}
        placeholder={isCheckout ? "Pickup note (optional)" : "Condition / return note (optional)"}
        aria-label={isCheckout ? "Pickup note" : "Return note"}
      />
      {state.fieldErrors?.note && <p className="field-error">{state.fieldErrors.note}</p>}
      {isCheckout && early && <p className="text-xs text-amber-700">Booking starts later - early pickup.</p>}
      {isCheckout && datesPassed && (
        <label className="flex items-center gap-1 text-xs text-amber-800">
          <input type="checkbox" name="confirmLate" /> Booking dates have passed - confirm pickup anyway
        </label>
      )}
      <button type="submit" disabled={pending} className={isCheckout ? "btn-primary py-1.5" : "btn-success py-1.5"}>
        {pending ? "Saving…" : isCheckout ? "Mark picked up" : "Mark returned"}
      </button>
      {state.message && <p className={`text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
    </form>
  );
}
