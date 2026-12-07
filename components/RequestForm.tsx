"use client";

import Link from "next/link";
import { useState } from "react";
import { submitLoanRequest } from "@/app/actions/requester";
import { DEPARTMENTS } from "@/lib/departments";
import { addDays, daysBetween, isValidIsoDate } from "@/lib/dates";
import type { ActionResult, Equipment } from "@/lib/types";
import {
  EMPTY_FORM,
  MAX_DAYS_AHEAD,
  MAX_LOAN_DAYS,
  PURPOSE_MAX,
  validateLoanRequest,
  type LoanRequestField,
  type LoanRequestFormValues,
} from "@/lib/validation";

/** Props for the public request form (a client component). */
interface RequestFormProps {
  /** Borrowable equipment, loaded on the server and passed down. */
  equipment: Equipment[];
  /** Pre-selected item when arriving from "Request this item" on the catalogue. */
  initialEquipmentId?: number;
  /** Campus "today" computed on the server so client and server agree on date limits. */
  today: string;
}

export default function RequestForm({ equipment, initialEquipmentId, today }: RequestFormProps) {
  const startValues: LoanRequestFormValues = {
    ...EMPTY_FORM,
    equipmentId:
      initialEquipmentId && equipment.some((e) => e.id === initialEquipmentId) ? String(initialEquipmentId) : "",
  };

  const [values, setValues] = useState<LoanRequestFormValues>(startValues);
  const [touched, setTouched] = useState<{ [key: string]: boolean }>({});
  const [result, setResult] = useState<ActionResult>({ ok: false });
  const [pending, setPending] = useState(false);

  // Run the shared validation rules on every change, show errors once a field is touched.
  const errors = validateLoanRequest(values, equipment, today);
  const selected = equipment.find((e) => String(e.id) === values.equipmentId);
  const loanDays =
    isValidIsoDate(values.neededFrom) && isValidIsoDate(values.neededUntil) && values.neededUntil >= values.neededFrom
      ? daysBetween(values.neededFrom, values.neededUntil) + 1
      : null;

  const errorFor = (field: LoanRequestField): string | undefined =>
    (touched[field] ? errors[field] : undefined) ?? (result.ok ? undefined : result.fieldErrors?.[field]);

  const update =
    (field: LoanRequestField) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value = e.target.value;
      setValues((v) => {
        const next = { ...v, [field]: value };
        // Convenience: picking a start date pre-fills a same-day return date.
        if (field === "neededFrom" && (!v.neededUntil || v.neededUntil < value)) next.neededUntil = value;
        return next;
      });
    };

  const blur = (field: LoanRequestField) => () => setTouched((t) => ({ ...t, [field]: true }));

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (Object.keys(errors).length > 0) {
      setTouched({
        requesterName: true,
        requesterEmail: true,
        department: true,
        equipmentId: true,
        quantity: true,
        purpose: true,
        neededFrom: true,
        neededUntil: true,
      });
      const first = Object.keys(errors)[0];
      document.getElementById(first)?.focus();
      return;
    }

    setPending(true);
    const formData = new FormData(e.currentTarget);
    const response = await submitLoanRequest(formData);
    setResult(response);
    setPending(false);
  }

  // ---- Success screen ---------------------------------------------------
  if (result.ok && result.trackingCode) {
    return (
      <div className="card border-emerald-300 bg-emerald-50 text-center">
        <h2 className="text-xl font-bold text-emerald-900">Request submitted!</h2>
        <p className="mt-2 text-sm text-emerald-900">
          The Equipment Coordinator will review it. Save your tracking code to check its status at any time - no need to
          email anyone.
        </p>
        <p className="my-5 font-mono text-4xl font-bold tracking-widest text-emerald-950" data-testid="tracking-code">
          {result.trackingCode}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href={`/status/${result.trackingCode}`} className="btn-primary">
            View request status
          </Link>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setResult({ ok: false });
              setValues(EMPTY_FORM);
              setTouched({});
            }}
          >
            Submit another request
          </button>
        </div>
      </div>
    );
  }

  // ---- Form ---------------------------------------------------------------
  const inputClass = (field: LoanRequestField) => `input ${errorFor(field) ? "input-error" : ""}`;

  return (
    <form onSubmit={handleSubmit} noValidate className="card space-y-5">
      {result.message && !result.ok && (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {result.message}
        </div>
      )}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">About you</legend>
        <div>
          <label htmlFor="requesterName" className="label">Full name</label>
          <input
            id="requesterName"
            name="requesterName"
            className={inputClass("requesterName")}
            value={values.requesterName}
            onChange={update("requesterName")}
            onBlur={blur("requesterName")}
            autoComplete="name"
            placeholder="e.g. Sofia Lindqvist"
          />
          {errorFor("requesterName") && <p className="field-error">{errorFor("requesterName")}</p>}
        </div>
        <div>
          <label htmlFor="requesterEmail" className="label">College email</label>
          <input
            id="requesterEmail"
            name="requesterEmail"
            type="email"
            className={inputClass("requesterEmail")}
            value={values.requesterEmail}
            onChange={update("requesterEmail")}
            onBlur={blur("requesterEmail")}
            autoComplete="email"
            placeholder="first.last@mohawkcollege.ca"
          />
          {errorFor("requesterEmail") && <p className="field-error">{errorFor("requesterEmail")}</p>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="department" className="label">Department</label>
          <select
            id="department"
            name="department"
            className={inputClass("department")}
            value={values.department}
            onChange={update("department")}
            onBlur={blur("department")}
          >
            <option value="">Choose your department…</option>
            {DEPARTMENTS.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
          {errorFor("department") && <p className="field-error">{errorFor("department")}</p>}
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">What you need</legend>
        <div className="sm:col-span-2">
          <label htmlFor="equipmentId" className="label">Equipment</label>
          <select
            id="equipmentId"
            name="equipmentId"
            className={inputClass("equipmentId")}
            value={values.equipmentId}
            onChange={update("equipmentId")}
            onBlur={blur("equipmentId")}
          >
            <option value="">Choose an item…</option>
            {equipment.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name} ({e.category}){e.status === "maintenance" ? " - in maintenance" : ""}
              </option>
            ))}
          </select>
          {errorFor("equipmentId") && <p className="field-error">{errorFor("equipmentId")}</p>}
          {selected && (
            <p className="mt-1 text-xs text-slate-500">
              {selected.description} The depot owns {selected.totalQuantity}.
            </p>
          )}
          {selected?.status === "maintenance" && (
            <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
              Heads up: this item is currently in maintenance{selected.statusNote ? ` (${selected.statusNote})` : ""}. You
              can still request it, but the Coordinator may not be able to approve it.
            </p>
          )}
        </div>
        <div>
          <label htmlFor="quantity" className="label">Quantity</label>
          <input
            id="quantity"
            name="quantity"
            type="number"
            min={1}
            max={selected?.totalQuantity}
            inputMode="numeric"
            className={inputClass("quantity")}
            value={values.quantity}
            onChange={update("quantity")}
            onBlur={blur("quantity")}
          />
          {errorFor("quantity") && <p className="field-error">{errorFor("quantity")}</p>}
        </div>
        <div>
          <label htmlFor="neededFrom" className="label">Needed from</label>
          <input
            id="neededFrom"
            name="neededFrom"
            type="date"
            min={today}
            max={addDays(today, MAX_DAYS_AHEAD)}
            className={inputClass("neededFrom")}
            value={values.neededFrom}
            onChange={update("neededFrom")}
            onBlur={blur("neededFrom")}
          />
          {errorFor("neededFrom") && <p className="field-error">{errorFor("neededFrom")}</p>}
        </div>
        <div>
          <label htmlFor="neededUntil" className="label">Return by</label>
          <input
            id="neededUntil"
            name="neededUntil"
            type="date"
            min={values.neededFrom || today}
            className={inputClass("neededUntil")}
            value={values.neededUntil}
            onChange={update("neededUntil")}
            onBlur={blur("neededUntil")}
          />
          {errorFor("neededUntil") && <p className="field-error">{errorFor("neededUntil")}</p>}
        </div>
        <div className="flex items-end">
          <p className="text-sm text-slate-600">
            {loanDays ? (
              <>
                Loan length: <strong>{loanDays} day{loanDays === 1 ? "" : "s"}</strong>
              </>
            ) : (
              <>Max loan: {MAX_LOAN_DAYS} days</>
            )}
          </p>
        </div>
        <div className="sm:col-span-3">
          <label htmlFor="purpose" className="label">Reason / event</label>
          <textarea
            id="purpose"
            name="purpose"
            rows={3}
            className={inputClass("purpose")}
            value={values.purpose}
            onChange={update("purpose")}
            onBlur={blur("purpose")}
            placeholder="e.g. Guest lecture in BUSN-201, room G102"
          />
          <div className="flex justify-between">
            {errorFor("purpose") ? <p className="field-error">{errorFor("purpose")}</p> : <span />}
            <span className="mt-1 text-xs text-slate-400">
              {values.purpose.trim().length}/{PURPOSE_MAX}
            </span>
          </div>
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">No account needed. You&apos;ll get a tracking code after submitting.</p>
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Submitting…" : "Submit request"}
        </button>
      </div>
    </form>
  );
}
