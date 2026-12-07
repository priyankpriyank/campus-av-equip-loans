"use server";

import { getRequestableEquipment } from "@/lib/equipment";
import { createRequest } from "@/lib/requests";
import { revalidateAfterRequestChange } from "@/lib/revalidate";
import type { ActionResult } from "@/lib/types";
import {
  toLoanRequestInput,
  validateLoanRequest,
  type LoanRequestField,
  type LoanRequestFormValues,
} from "@/lib/validation";

/**
 * Server action: a Requester submits a new loan request. No login required.
 * The client form already validated, but we validate again here because a
 * server action is just a public POST endpoint and can be called directly.
 */
export async function submitLoanRequest(
  _prev: ActionResult<LoanRequestField>,
  formData: FormData,
): Promise<ActionResult<LoanRequestField>> {
  const get = (k: LoanRequestField) => String(formData.get(k) ?? "");
  const values: LoanRequestFormValues = {
    requesterName: get("requesterName"),
    requesterEmail: get("requesterEmail"),
    department: get("department"),
    equipmentId: get("equipmentId"),
    quantity: get("quantity"),
    purpose: get("purpose"),
    neededFrom: get("neededFrom"),
    neededUntil: get("neededUntil"),
  };

  const fieldErrors = validateLoanRequest(values, getRequestableEquipment());
  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, message: "Please fix the highlighted fields.", fieldErrors };
  }

  try {
    const { trackingCode } = createRequest(toLoanRequestInput(values));
    revalidateAfterRequestChange(trackingCode);
    return { ok: true, trackingCode, message: "Your request has been submitted." };
  } catch (err) {
    console.error("submitLoanRequest failed", err);
    return { ok: false, message: "Something went wrong saving your request. Please try again." };
  }
}
