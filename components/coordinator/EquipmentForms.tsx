"use client";

import { useActionState } from "react";
import { createEquipmentAction, updateEquipmentAction } from "@/app/actions/coordinator";
import type { ActionResult, Equipment } from "@/lib/types";

type Field = "name" | "category" | "description" | "totalQuantity" | "status" | "statusNote";
const INITIAL: ActionResult<Field> = { ok: false };

interface EquipmentEditFormProps {
  item: Equipment;
  /** Units currently out, shown as context when lowering the quantity. */
  checkedOutNow: number;
}

/** Inline editor for one equipment item: quantity owned and maintenance status. */
export function EquipmentEditForm({ item, checkedOutNow }: EquipmentEditFormProps) {
  const [state, action, pending] = useActionState(updateEquipmentAction, INITIAL);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[6rem_10rem_1fr_auto] sm:items-start">
      <input type="hidden" name="equipmentId" value={item.id} />
      <div>
        <label className="label text-xs" htmlFor={`qty-${item.id}`}>Owned</label>
        <input id={`qty-${item.id}`} name="totalQuantity" type="number" min={0} defaultValue={item.totalQuantity}
          className={`input ${state.fieldErrors?.totalQuantity ? "input-error" : ""}`} />
        {state.fieldErrors?.totalQuantity && <p className="field-error">{state.fieldErrors.totalQuantity}</p>}
        <p className="mt-1 text-xs text-slate-500">{checkedOutNow} out now</p>
      </div>
      <div>
        <label className="label text-xs" htmlFor={`status-${item.id}`}>Status</label>
        <select id={`status-${item.id}`} name="status" defaultValue={item.status} className="input">
          <option value="active">Active</option>
          <option value="maintenance">In maintenance</option>
          <option value="retired">Retired (hidden)</option>
        </select>
      </div>
      <div>
        <label className="label text-xs" htmlFor={`note-${item.id}`}>Status note</label>
        <input id={`note-${item.id}`} name="statusNote" defaultValue={item.statusNote ?? ""}
          placeholder="e.g. Bulb replacement, back next week"
          className={`input ${state.fieldErrors?.statusNote ? "input-error" : ""}`} />
        {state.fieldErrors?.statusNote && <p className="field-error">{state.fieldErrors.statusNote}</p>}
        {state.message && <p className={`mt-1 text-xs ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
      </div>
      <div className="sm:pt-5">
        <button type="submit" className="btn-secondary" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}

interface NewEquipmentFormProps {
  categories: string[];
}

/** Form for adding a brand-new item to the catalogue. */
export function NewEquipmentForm({ categories }: NewEquipmentFormProps) {
  const [state, action, pending] = useActionState(createEquipmentAction, INITIAL);
  return (
    <form action={action} key={state.ok ? state.message : "form"} className="grid gap-3 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="new-name">Item name</label>
        <input id="new-name" name="name" className={`input ${state.fieldErrors?.name ? "input-error" : ""}`} />
        {state.fieldErrors?.name && <p className="field-error">{state.fieldErrors.name}</p>}
      </div>
      <div>
        <label className="label" htmlFor="new-category">Category</label>
        <input id="new-category" name="category" list="category-list"
          className={`input ${state.fieldErrors?.category ? "input-error" : ""}`} />
        <datalist id="category-list">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        {state.fieldErrors?.category && <p className="field-error">{state.fieldErrors.category}</p>}
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="new-description">Description</label>
        <input id="new-description" name="description" className={`input ${state.fieldErrors?.description ? "input-error" : ""}`} />
        {state.fieldErrors?.description && <p className="field-error">{state.fieldErrors.description}</p>}
      </div>
      <div>
        <label className="label" htmlFor="new-qty">Quantity owned</label>
        <input id="new-qty" name="totalQuantity" type="number" min={1} defaultValue={1}
          className={`input ${state.fieldErrors?.totalQuantity ? "input-error" : ""}`} />
        {state.fieldErrors?.totalQuantity && <p className="field-error">{state.fieldErrors.totalQuantity}</p>}
      </div>
      <div className="flex items-end gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>{pending ? "Adding…" : "Add item"}</button>
        {state.message && <p className={`text-sm ${state.ok ? "text-emerald-700" : "text-red-700"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
