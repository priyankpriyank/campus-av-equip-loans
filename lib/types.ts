/**
 * Shared TypeScript types for the whole application.
 *
 * The LoanRequest type below is THE single definition of what a loan request
 * looks like. Every page, component, server action, and query helper imports it
 * from here rather than re-declaring the fields.
 */

/** Lifecycle states a request can be in (replaces the free-text "Status" column). */
export const LOAN_STATUSES = ["pending", "approved", "denied", "checked_out", "returned", "cancelled"] as const;
export type LoanStatus = (typeof LOAN_STATUSES)[number];

/** Staff roles that require a login. Requesters never need an account. */
export type StaffRole = "coordinator" | "depot";

/** Equipment availability as set by the Coordinator (e.g. pulled for maintenance). */
export const EQUIPMENT_STATUSES = ["active", "maintenance", "retired"] as const;
export type EquipmentStatus = (typeof EQUIPMENT_STATUSES)[number];

/** A borrowable item (or a pool of identical units) held at the Equipment Depot. */
export interface Equipment {
  id: number;
  name: string;
  category: string;
  description: string;
  totalQuantity: number;
  status: EquipmentStatus;
  statusNote: string | null;
  createdAt: string;
}

/** Equipment plus live counts used by the catalogue and the API. */
export interface EquipmentWithAvailability extends Equipment {
  /** Units physically out of the depot right now (checked out, not yet returned). */
  checkedOutNow: number;
  /** Units on the shelf right now (0 if under maintenance/retired). */
  availableNow: number;
}

/**
 * A single loan request: one item type (with a quantity) for a date range.
 * Mirrors and cleans up the columns of the original tracking spreadsheet.
 */
export type LoanRequest = {
  id: number;
  /** Public code the requester uses to look up their request, e.g. "EQ-7K3F9X". */
  trackingCode: string;
  requesterName: string;
  requesterEmail: string;
  department: string;
  equipmentId: number;
  /** Denormalised from the equipment table for display. */
  equipmentName: string;
  quantity: number;
  purpose: string;
  /** ISO dates (YYYY-MM-DD). The spreadsheet mixed four different date formats. */
  neededFrom: string;
  neededUntil: string;
  status: LoanStatus;
  /** Coordinator's reason (required when denying, optional note when approving). */
  decisionReason: string | null;
  decidedBy: string | null;
  decidedAt: string | null;
  checkedOutBy: string | null;
  checkedOutAt: string | null;
  returnedBy: string | null;
  returnedAt: string | null;
  /** Depot notes captured at pickup / return (condition, late reason, ...). */
  depotNotes: string | null;
  createdAt: string;
  updatedAt: string;
};

/** The subset of LoanRequest fields a requester fills in on the public form. */
export type NewLoanRequestInput = Pick<
  LoanRequest,
  "requesterName" | "requesterEmail" | "department" | "equipmentId" | "quantity" | "purpose" | "neededFrom" | "neededUntil"
>;

/** The public, privacy-safe view of a request shown on the status lookup page. */
export type PublicLoanRequest = Omit<LoanRequest, "requesterEmail" | "requesterName"> & {
  /** e.g. "Sofia L." -- enough to recognise your own request without exposing details. */
  requesterDisplayName: string;
};

/** One entry in a request's history (audit trail shown on the status page). */
export interface RequestEvent {
  id: number;
  requestId: number;
  action: "submitted" | "approved" | "denied" | "checked_out" | "returned" | "cancelled" | "note";
  actor: string;
  note: string | null;
  createdAt: string;
}

/** Information surfaced to the Coordinator to help decide; never decides by itself. */
export interface ConflictReport {
  /** Approved / checked-out bookings for the same item whose dates overlap. */
  overlappingBookings: LoanRequest[];
  /** Other pending requests competing for the same item and dates. */
  competingPending: LoanRequest[];
  /** Peak number of units already committed on any overlapping day. */
  peakCommitted: number;
  totalQuantity: number;
  /** True if approving would commit more units than the depot owns on some day. */
  exceedsStock: boolean;
  equipmentStatus: EquipmentStatus;
  equipmentStatusNote: string | null;
  /** Active (approved / checked-out) requests from the same department. */
  departmentActiveCount: number;
  /** Requests from this requester currently overdue. */
  requesterOverdueCount: number;
}

/** Single-row app-wide settings table. */
export interface AppSettings {
  apiEnabled: boolean;
  updatedAt: string;
  updatedBy: string | null;
}

/** Result shape returned by form server actions to client components. */
export type ActionResult<TFields extends string = string> = {
  ok: boolean;
  message?: string;
  fieldErrors?: Partial<Record<TFields, string>>;
  /** Set on successful submission so the client can show / link to the status page. */
  trackingCode?: string;
};
