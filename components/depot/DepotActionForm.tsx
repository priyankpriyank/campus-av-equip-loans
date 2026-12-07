"use client";

import { useActionState } from "react";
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

const INITIAL: ActionResult<"note"> = { ok: false };

/** Pickup / return controls on the Depot desk. */
export default function DepotActionForm({ requestId, kind, datesPassed = false, early = false }: DepotActionFormProps) {
  const [state, action, pending] = useActionState(kind === "checkout" ? checkOutAction : returnAction, INITIAL);
  const isCheckout = kind === "checkout";

  return (
    <form action={action} className="flex min-w-56 flex-col gap-2">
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
