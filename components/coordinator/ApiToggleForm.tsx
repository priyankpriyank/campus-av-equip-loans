"use client";

import { useState } from "react";
import { toggleApiAction } from "@/app/actions/coordinator";
import type { ActionResult } from "@/lib/types";

interface ApiToggleFormProps {
  apiEnabled: boolean;
}

export default function ApiToggleForm({ apiEnabled }: ApiToggleFormProps) {
  const [state, setState] = useState<ActionResult>({ ok: false });
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const formData = new FormData(e.currentTarget);
    const response = await toggleApiAction(formData);
    setState(response);
    setPending(false);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <input type="hidden" name="enabled" value={apiEnabled ? "false" : "true"} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${
              apiEnabled ? "bg-emerald-100 text-emerald-800" : "bg-red-100 text-red-800"
            }`}
          >
            {apiEnabled ? "Enabled" : "Disabled"}
          </span>
          <p className="text-sm text-slate-600">
            {apiEnabled
              ? "External systems can query the read-only equipment endpoints."
              : "Both API endpoints are blocked and return HTTP 503."}
          </p>
        </div>
        <button type="submit" disabled={pending} className={apiEnabled ? "btn-danger" : "btn-success"}>
          {pending ? "Updating…" : apiEnabled ? "Disable API" : "Enable API"}
        </button>
      </div>
      {state.message && (
        <p role="status" className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
