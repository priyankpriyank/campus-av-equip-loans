/**
 * Validation for a new loan request. Pure TypeScript with no server-only
 * imports, so the SAME rules run in the browser (client form, instant
 * feedback) and again inside the server action (never trust the client).
 */
import { DEPARTMENTS } from "./departments";
import { daysBetween, isValidIsoDate, todayLocal } from "./dates";
import type { EquipmentStatus, NewLoanRequestInput } from "./types";

export const MAX_LOAN_DAYS = 14;
export const MAX_DAYS_AHEAD = 180;
export const PURPOSE_MIN = 10;
export const PURPOSE_MAX = 500;
export const EMAIL_DOMAIN = "mohawkcollege.ca";

/** Raw values exactly as they come out of the form (everything is a string). */
export interface LoanRequestFormValues {
  requesterName: string;
  requesterEmail: string;
  department: string;
  equipmentId: string;
  quantity: string;
  purpose: string;
  neededFrom: string;
  neededUntil: string;
}

export type LoanRequestField =
  | "requesterName"
  | "requesterEmail"
  | "department"
  | "equipmentId"
  | "quantity"
  | "purpose"
  | "neededFrom"
  | "neededUntil";

export interface LoanRequestErrors {
  requesterName?: string;
  requesterEmail?: string;
  department?: string;
  equipmentId?: string;
  quantity?: string;
  purpose?: string;
  neededFrom?: string;
  neededUntil?: string;
}

/** Minimal equipment info the validator needs (works with the full Equipment type too). */
export interface EquipmentForValidation {
  id: number;
  name: string;
  totalQuantity: number;
  status: EquipmentStatus;
}

const NAME_PATTERN = /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*(\s+[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ'’.\-]*)+$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateLoanRequest(
  values: LoanRequestFormValues,
  equipment: EquipmentForValidation[],
  today: string = todayLocal(),
): LoanRequestErrors {
  const errors: LoanRequestErrors = {};
  const name = values.requesterName.trim();
  const email = values.requesterEmail.trim().toLowerCase();
  const purpose = values.purpose.trim();

  // 1. Full name: required, length-limited, first AND last name, letters only.
  if (!name) errors.requesterName = "Please enter your name.";
  else if (name.length < 3 || name.length > 80) errors.requesterName = "Name must be between 3 and 80 characters.";
  else if (!NAME_PATTERN.test(name))
    errors.requesterName = "Enter your first and last name (letters, spaces, hyphens and apostrophes only).";

  // 2. Email: valid format AND a college address (loans are for staff and faculty).
  if (!email) errors.requesterEmail = "Please enter your email address.";
  else if (!EMAIL_PATTERN.test(email)) errors.requesterEmail = "That doesn't look like a valid email address.";
  else if (!email.endsWith(`@${EMAIL_DOMAIN}`))
    errors.requesterEmail = `Use your @${EMAIL_DOMAIN} address - equipment loans are for college staff and faculty.`;

  // 3. Department must be one from the list.
  if (!values.department) errors.department = "Please choose your department.";
  else if (!DEPARTMENTS.includes(values.department))
    errors.department = "Please choose a department from the list.";

  // 4. Equipment must be a real, borrowable item.
  const equipmentId = Number(values.equipmentId);
  const item = equipment.find((e) => e.id === equipmentId);
  if (!values.equipmentId) errors.equipmentId = "Please choose the equipment you need.";
  else if (!item || item.status === "retired") errors.equipmentId = "That item isn't available to borrow.";

  // 5. Quantity: whole number, at least 1, no more than the depot owns.
  const qtyText = values.quantity.trim();
  const quantity = Number(qtyText);
  if (!qtyText) errors.quantity = "Please enter a quantity.";
  else if (!/^\d+$/.test(qtyText) || !Number.isInteger(quantity) || quantity < 1)
    errors.quantity = "Quantity must be a whole number of at least 1.";
  else if (item && quantity > item.totalQuantity)
    errors.quantity = `The depot only has ${item.totalQuantity} of this item.`;

  // 6. Start date: real date, not in the past, not too far ahead.
  const fromOk = isValidIsoDate(values.neededFrom);
  if (!values.neededFrom) errors.neededFrom = "Please choose a start date.";
  else if (!fromOk) errors.neededFrom = "Please enter a valid date.";
  else if (values.neededFrom < today) errors.neededFrom = "The start date can't be in the past.";
  else if (daysBetween(today, values.neededFrom) > MAX_DAYS_AHEAD)
    errors.neededFrom = `Requests can be made at most ${MAX_DAYS_AHEAD} days in advance.`;

  // 7 & 8. End date: real date, not before the start, loan no longer than the maximum.
  if (!values.neededUntil) errors.neededUntil = "Please choose a return date.";
  else if (!isValidIsoDate(values.neededUntil)) errors.neededUntil = "Please enter a valid date.";
  else if (fromOk && values.neededUntil < values.neededFrom)
    errors.neededUntil = "The return date can't be before the start date.";
  else if (fromOk && daysBetween(values.neededFrom, values.neededUntil) + 1 > MAX_LOAN_DAYS)
    errors.neededUntil = `Loans can be at most ${MAX_LOAN_DAYS} days. Contact the Coordinator for longer loans.`;

  // 9. Purpose: required with a meaningful length.
  if (!purpose) errors.purpose = "Please tell us what the equipment is for.";
  else if (purpose.length < PURPOSE_MIN) errors.purpose = `Please give a little more detail (at least ${PURPOSE_MIN} characters).`;
  else if (purpose.length > PURPOSE_MAX) errors.purpose = `Please keep this under ${PURPOSE_MAX} characters.`;

  return errors;
}

/** Converts validated raw form values into the typed input stored in the database. */
export function toLoanRequestInput(values: LoanRequestFormValues): NewLoanRequestInput {
  return {
    requesterName: values.requesterName.trim().replace(/\s+/g, " "),
    requesterEmail: values.requesterEmail.trim().toLowerCase(),
    department: values.department,
    equipmentId: Number(values.equipmentId),
    quantity: Number(values.quantity),
    purpose: values.purpose.trim(),
    neededFrom: values.neededFrom,
    neededUntil: values.neededUntil,
  };
}

export const EMPTY_FORM: LoanRequestFormValues = {
  requesterName: "",
  requesterEmail: "",
  department: "",
  equipmentId: "",
  quantity: "1",
  purpose: "",
  neededFrom: "",
  neededUntil: "",
};
