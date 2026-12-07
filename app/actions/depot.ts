"use server";

import { getAuthorizedUser } from "@/lib/auth";
import { todayLocal } from "@/lib/dates";
import { checkOutRequest, getRequestById, returnRequest } from "@/lib/requests";
import { revalidateAfterRequestChange } from "@/lib/revalidate";
import type { ActionResult } from "@/lib/types";

function readNote(formData: FormData): string | null | { error: string } {
  const note = String(formData.get("note") ?? "").trim();
  if (note.length > 300) return { error: "Keep the note under 300 characters." };
  return note || null;
}

/** Server action: Depot Staff hand an APPROVED request's equipment to the requester. */
export async function checkOutAction(formData: FormData): Promise<ActionResult> {
  const user = await getAuthorizedUser("depot");
  if (!user) return { ok: false, message: "Only signed-in Depot Staff can check equipment out." };
  const actor = user.name;
  const request = await getRequestById(Number(formData.get("requestId")));
  if (!request) return { ok: false, message: "That request no longer exists." };
  if (request.status !== "approved") {
    return {
      ok: false,
      message: "Only approved requests can be checked out. It may have been cancelled or already picked up.",
    };
  }
  const note = readNote(formData);
  if (note && typeof note === "object") return { ok: false, fieldErrors: { note: note.error } };
  if (request.neededUntil < todayLocal() && formData.get("confirmLate") !== "on") {
    return { ok: false, message: "This booking's dates have already passed. Tick the box to confirm the pickup anyway." };
  }

  const updated = await checkOutRequest(request.id, actor, note);
  if (!updated) return { ok: false, message: "Could not record the pickup - please refresh." };
  revalidateAfterRequestChange(request.trackingCode);
  return { ok: true, message: `${request.trackingCode} checked out to ${request.requesterName}.` };
}

/** Server action: Depot Staff receive the equipment back. */
export async function returnAction(formData: FormData): Promise<ActionResult> {
  const user = await getAuthorizedUser("depot");
  if (!user) return { ok: false, message: "Only signed-in Depot Staff can check equipment back in." };
  const actor = user.name;
  const request = await getRequestById(Number(formData.get("requestId")));
  if (!request) return { ok: false, message: "That request no longer exists." };
  if (request.status !== "checked_out") return { ok: false, message: "Only checked-out equipment can be returned." };
  const note = readNote(formData);
  if (note && typeof note === "object") return { ok: false, fieldErrors: { note: note.error } };

  const updated = await returnRequest(request.id, actor, note);
  if (!updated) return { ok: false, message: "Could not record the return - please refresh." };
  revalidateAfterRequestChange(request.trackingCode);
  return { ok: true, message: `${request.trackingCode} returned.` };
}
