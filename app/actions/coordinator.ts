"use server";

import { revalidatePath } from "next/cache";
import { getAuthorizedUser } from "@/lib/auth";
import { createEquipment, equipmentNameExists, getEquipmentById, updateEquipment } from "@/lib/equipment";
import { approveRequest, cancelRequest, denyRequest, getConflictReport, getRequestById } from "@/lib/requests";
import { revalidateAfterEquipmentChange, revalidateAfterRequestChange } from "@/lib/revalidate";
import { setApiEnabled } from "@/lib/settings";
import { EQUIPMENT_STATUSES, type ActionResult, type EquipmentStatus } from "@/lib/types";

/**
 * Server action: the Coordinator's explicit approve / deny decision.
 * The app NEVER decides automatically; conflicts are surfaced as warnings,
 * and approving despite one requires the Coordinator to tick an acknowledgement.
 */
export async function decideRequestAction(
  _prev: ActionResult<"reason" | "acknowledge">,
  formData: FormData,
): Promise<ActionResult<"reason" | "acknowledge">> {
  const user = await getAuthorizedUser("coordinator");
  if (!user) return { ok: false, message: "Only a signed-in Coordinator can approve or deny requests." };
  const actor = user.name;
  const id = Number(formData.get("requestId"));
  const decision = String(formData.get("decision") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();

  const request = Number.isInteger(id) ? getRequestById(id) : null;
  if (!request) return { ok: false, message: "That request no longer exists." };
  if (request.status !== "pending") {
    return { ok: false, message: `This request has already been ${request.status.replace("_", " ")}.` };
  }
  if (reason.length > 500) return { ok: false, fieldErrors: { reason: "Keep the note under 500 characters." } };

  if (decision === "approve") {
    const report = getConflictReport(request);
    const needsAck = report.exceedsStock || report.equipmentStatus !== "active";
    if (needsAck && formData.get("acknowledge") !== "on") {
      return {
        ok: false,
        fieldErrors: { acknowledge: "Tick this box to confirm you want to approve despite the warning above." },
      };
    }
    if (!approveRequest(id, actor, reason || null)) return { ok: false, message: "Could not approve - it may have just changed." };
    revalidateAfterRequestChange(request.trackingCode);
    return { ok: true, message: `Approved ${request.trackingCode}.` };
  }

  if (decision === "deny") {
    if (reason.length < 5) {
      return { ok: false, fieldErrors: { reason: "A short reason is required when denying (the requester will see it)." } };
    }
    if (!denyRequest(id, actor, reason)) return { ok: false, message: "Could not deny - it may have just changed." };
    revalidateAfterRequestChange(request.trackingCode);
    return { ok: true, message: `Denied ${request.trackingCode}.` };
  }

  return { ok: false, message: "Choose approve or deny." };
}

/** Server action: cancel a pending/approved request (e.g. requester no longer needs it, or never picked it up). */
export async function cancelRequestAction(
  _prev: ActionResult<"reason">,
  formData: FormData,
): Promise<ActionResult<"reason">> {
  const user = await getAuthorizedUser("coordinator");
  if (!user) return { ok: false, message: "Only a signed-in Coordinator can cancel requests." };
  const actor = user.name;
  const id = Number(formData.get("requestId"));
  const reason = String(formData.get("reason") ?? "").trim();
  const request = getRequestById(id);
  if (!request) return { ok: false, message: "That request no longer exists." };
  if (reason.length < 5) return { ok: false, fieldErrors: { reason: "Please give a short reason for cancelling." } };
  if (!cancelRequest(id, actor, reason)) {
    return { ok: false, message: "Only pending or approved requests can be cancelled." };
  }
  revalidateAfterRequestChange(request.trackingCode);
  return { ok: true, message: `Cancelled ${request.trackingCode}.` };
}

type EquipmentField = "name" | "category" | "description" | "totalQuantity" | "status" | "statusNote";

/** Server action: add a new equipment item to the catalogue. */
export async function createEquipmentAction(
  _prev: ActionResult<EquipmentField>,
  formData: FormData,
): Promise<ActionResult<EquipmentField>> {
  const user = await getAuthorizedUser("coordinator");
  if (!user) return { ok: false, message: "Only a signed-in Coordinator can manage equipment." };
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const qtyText = String(formData.get("totalQuantity") ?? "").trim();
  const totalQuantity = Number(qtyText);

  const fieldErrors: Partial<Record<EquipmentField, string>> = {};
  if (name.length < 3 || name.length > 80) fieldErrors.name = "Name must be 3-80 characters.";
  else if (equipmentNameExists(name)) fieldErrors.name = "An item with this name already exists.";
  if (category.length < 2 || category.length > 50) fieldErrors.category = "Category must be 2-50 characters.";
  if (description.length > 300) fieldErrors.description = "Keep the description under 300 characters.";
  if (!/^\d+$/.test(qtyText) || totalQuantity < 1 || totalQuantity > 500)
    fieldErrors.totalQuantity = "Quantity must be a whole number from 1 to 500.";
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  createEquipment({ name, category, description, totalQuantity });
  revalidateAfterEquipmentChange();
  return { ok: true, message: `Added ${name}.` };
}

/** Server action: change quantity / status (e.g. pull an item for maintenance). */
export async function updateEquipmentAction(
  _prev: ActionResult<EquipmentField>,
  formData: FormData,
): Promise<ActionResult<EquipmentField>> {
  const user = await getAuthorizedUser("coordinator");
  if (!user) return { ok: false, message: "Only a signed-in Coordinator can manage equipment." };
  const id = Number(formData.get("equipmentId"));
  const item = getEquipmentById(id);
  if (!item) return { ok: false, message: "That item no longer exists." };

  const qtyText = String(formData.get("totalQuantity") ?? "").trim();
  const totalQuantity = Number(qtyText);
  const status = String(formData.get("status") ?? "") as EquipmentStatus;
  const statusNote = String(formData.get("statusNote") ?? "").trim();

  const fieldErrors: Partial<Record<EquipmentField, string>> = {};
  if (!/^\d+$/.test(qtyText) || totalQuantity > 500) fieldErrors.totalQuantity = "Whole number from 0 to 500.";
  if (!EQUIPMENT_STATUSES.includes(status)) fieldErrors.status = "Choose a valid status.";
  if (status === "maintenance" && statusNote.length < 3) fieldErrors.statusNote = "Add a short note explaining the maintenance.";
  if (statusNote.length > 200) fieldErrors.statusNote = "Keep the note under 200 characters.";
  if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

  updateEquipment(id, { totalQuantity, status, statusNote: statusNote || null });
  revalidateAfterEquipmentChange();
  return { ok: true, message: `Saved ${item.name}.` };
}

/** Server action: enable or disable the public read-only API endpoints. */
export async function toggleApiAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const user = await getAuthorizedUser("coordinator");
  if (!user) return { ok: false, message: "Only a signed-in Coordinator can change API settings." };

  const nextEnabled = formData.get("enabled") === "true";
  setApiEnabled(nextEnabled, user.name);
  revalidatePath("/coordinator/settings");
  return {
    ok: true,
    message: nextEnabled ? "Public equipment API is now enabled." : "Public equipment API is now disabled (returns HTTP 503).",
  };
}
