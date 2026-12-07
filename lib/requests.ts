import type { Database } from "sqlite";
import { openDB, nowIso } from "./db";
import { addDays, localDateOf, todayLocal } from "./dates";
import type {
  ConflictReport,
  EquipmentStatus,
  LoanRequest,
  LoanStatus,
  NewLoanRequestInput,
  PublicLoanRequest,
  RequestEvent,
  StatusCounts,
} from "./types";

interface LoanRequestRow {
  id: number;
  tracking_code: string;
  requester_name: string;
  requester_email: string;
  department: string;
  equipment_id: number;
  equipment_name: string;
  quantity: number;
  purpose: string;
  needed_from: string;
  needed_until: string;
  status: LoanStatus;
  decision_reason: string | null;
  decided_by: string | null;
  decided_at: string | null;
  checked_out_by: string | null;
  checked_out_at: string | null;
  returned_by: string | null;
  returned_at: string | null;
  depot_notes: string | null;
  created_at: string;
  updated_at: string;
}

function mapRequest(r: LoanRequestRow): LoanRequest {
  return {
    id: r.id,
    trackingCode: r.tracking_code,
    requesterName: r.requester_name,
    requesterEmail: r.requester_email,
    department: r.department,
    equipmentId: r.equipment_id,
    equipmentName: r.equipment_name,
    quantity: r.quantity,
    purpose: r.purpose,
    neededFrom: r.needed_from,
    neededUntil: r.needed_until,
    status: r.status,
    decisionReason: r.decision_reason,
    decidedBy: r.decided_by,
    decidedAt: r.decided_at,
    checkedOutBy: r.checked_out_by,
    checkedOutAt: r.checked_out_at,
    returnedBy: r.returned_by,
    returnedAt: r.returned_at,
    depotNotes: r.depot_notes,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const SELECT_REQUEST = `
  SELECT r.*, e.name AS equipment_name
  FROM loan_requests r JOIN equipment e ON e.id = r.equipment_id`;

// ------------------------------------------------------------------ derived state

/** Checked out and past the agreed return date. Derived, never stored, so it can't go stale. */
export function isOverdue(r: { status: LoanStatus; neededUntil: string }, today = todayLocal()): boolean {
  return r.status === "checked_out" && r.neededUntil < today;
}

/** Returned after the agreed date (the spreadsheet's "Returned late" status). */
export function wasReturnedLate(r: { status: LoanStatus; neededUntil: string; returnedAt: string | null }): boolean {
  return r.status === "returned" && Boolean(r.returnedAt) && localDateOf(r.returnedAt!) > r.neededUntil;
}

// ------------------------------------------------------------------ tracking codes

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading

export function generateTrackingCode(): string {
  let code = "EQ-";
  for (let i = 0; i < 6; i++) {
    const index = Math.floor(Math.random() * ALPHABET.length);
    code += ALPHABET[index];
  }
  return code;
}

export const TRACKING_CODE_PATTERN = /^EQ-[A-HJ-NP-Z2-9]{6}$/;

export function normaliseTrackingCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, "");
  return cleaned.startsWith("EQ-") ? cleaned : cleaned.startsWith("EQ") ? `EQ-${cleaned.slice(2)}` : `EQ-${cleaned}`;
}

// ------------------------------------------------------------------ reads

export async function getRequestById(id: number): Promise<LoanRequest | null> {
  const db = await openDB();
  try {
    const row = await db.get<LoanRequestRow>(`${SELECT_REQUEST} WHERE r.id = ?`, [id]);
    return row ? mapRequest(row) : null;
  } finally {
    await db.close();
  }
}

export async function getRequestByCode(code: string): Promise<LoanRequest | null> {
  const db = await openDB();
  try {
    const row = await db.get<LoanRequestRow>(`${SELECT_REQUEST} WHERE r.tracking_code = ?`, [code]);
    return row ? mapRequest(row) : null;
  } finally {
    await db.close();
  }
}

/** Privacy-safe version for the public status page (no email, abbreviated name). */
export function toPublicRequest(r: LoanRequest): PublicLoanRequest {
  const parts = r.requesterName.trim().split(/\s+/);
  const display = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  return {
    id: r.id,
    trackingCode: r.trackingCode,
    requesterDisplayName: display,
    department: r.department,
    equipmentId: r.equipmentId,
    equipmentName: r.equipmentName,
    quantity: r.quantity,
    purpose: r.purpose,
    neededFrom: r.neededFrom,
    neededUntil: r.neededUntil,
    status: r.status,
    decisionReason: r.decisionReason,
    decidedBy: r.decidedBy,
    decidedAt: r.decidedAt,
    checkedOutBy: r.checkedOutBy,
    checkedOutAt: r.checkedOutAt,
    returnedBy: r.returnedBy,
    returnedAt: r.returnedAt,
    depotNotes: r.depotNotes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

/** Most recently submitted tracking codes, used by generateStaticParams. */
export async function getRecentTrackingCodes(limit: number): Promise<string[]> {
  const db = await openDB();
  try {
    const rows = await db.all<{ tracking_code: string }[]>(
      "SELECT tracking_code FROM loan_requests ORDER BY created_at DESC, id DESC LIMIT ?",
      [limit],
    );
    return rows.map((r) => r.tracking_code);
  } finally {
    await db.close();
  }
}

export async function listRequests(statuses?: LoanStatus[]): Promise<LoanRequest[]> {
  const db = await openDB();
  try {
    if (statuses && statuses.length > 0) {
      const placeholders = statuses.map(() => "?").join(", ");
      const rows = await db.all<LoanRequestRow[]>(
        `${SELECT_REQUEST} WHERE r.status IN (${placeholders}) ORDER BY r.needed_from, r.created_at`,
        statuses,
      );
      return rows.map(mapRequest);
    }
    const rows = await db.all<LoanRequestRow[]>(`${SELECT_REQUEST} ORDER BY r.created_at DESC`);
    return rows.map(mapRequest);
  } finally {
    await db.close();
  }
}

export async function getEvents(requestId: number): Promise<RequestEvent[]> {
  const db = await openDB();
  try {
    const rows = await db.all<
      {
        id: number;
        request_id: number;
        action: RequestEvent["action"];
        actor: string;
        note: string | null;
        created_at: string;
      }[]
    >("SELECT id, request_id, action, actor, note, created_at FROM request_events WHERE request_id = ? ORDER BY created_at, id", [
      requestId,
    ]);
    return rows.map((e) => ({
      id: e.id,
      requestId: e.request_id,
      action: e.action,
      actor: e.actor,
      note: e.note,
      createdAt: e.created_at,
    }));
  } finally {
    await db.close();
  }
}

export async function countByStatus(): Promise<StatusCounts> {
  const db = await openDB();
  try {
    const counts: StatusCounts = {
      pending: 0,
      approved: 0,
      denied: 0,
      checked_out: 0,
      returned: 0,
      cancelled: 0,
      overdue: 0,
    };
    const rows = await db.all<{ status: LoanStatus; n: number }[]>(
      "SELECT status, COUNT(*) AS n FROM loan_requests GROUP BY status",
    );
    for (const r of rows) {
      counts[r.status] = r.n;
    }
    const overdueRow = await db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loan_requests WHERE status = 'checked_out' AND needed_until < ?",
      [todayLocal()],
    );
    counts.overdue = overdueRow ? overdueRow.n : 0;
    return counts;
  } finally {
    await db.close();
  }
}

// ------------------------------------------------------------------ decision support

/**
 * Builds the information the Coordinator sees next to a pending request.
 * This only REPORTS potential problems; it never approves or denies anything.
 */
export async function getConflictReport(request: LoanRequest): Promise<ConflictReport> {
  const db = await openDB();
  try {
    const today = todayLocal();
    const equipment = await db.get<{ total_quantity: number; status: EquipmentStatus; status_note: string | null }>(
      "SELECT total_quantity, status, status_note FROM equipment WHERE id = ?",
      [request.equipmentId],
    );
    if (!equipment) {
      throw new Error(`Equipment ${request.equipmentId} not found`);
    }

    // Bookings that hold units: approved ones for their date range, and checked-out ones
    // until they actually come back (an overdue item still blocks the shelf).
    const holdingRows = await db.all<LoanRequestRow[]>(
      `${SELECT_REQUEST} WHERE r.equipment_id = ? AND r.id != ? AND r.status IN ('approved', 'checked_out')`,
      [request.equipmentId, request.id],
    );
    const holding = holdingRows.map(mapRequest);

    const effectiveUntil = (r: LoanRequest) =>
      r.status === "checked_out" && r.neededUntil < today ? today : r.neededUntil;
    const overlaps = (r: LoanRequest) => r.neededFrom <= request.neededUntil && effectiveUntil(r) >= request.neededFrom;

    const overlappingBookings = holding.filter(overlaps);

    // Peak units already committed on any single day of the requested range.
    let peakCommitted = 0;
    for (let d = request.neededFrom, i = 0; d <= request.neededUntil && i < 366; d = addDays(d, 1), i++) {
      const onDay = overlappingBookings
        .filter((r) => r.neededFrom <= d && effectiveUntil(r) >= d)
        .reduce((sum, r) => sum + r.quantity, 0);
      peakCommitted = Math.max(peakCommitted, onDay);
    }

    const competingRows = await db.all<LoanRequestRow[]>(
      `${SELECT_REQUEST} WHERE r.equipment_id = ? AND r.id != ? AND r.status = 'pending'
       AND r.needed_from <= ? AND r.needed_until >= ? ORDER BY r.created_at`,
      [request.equipmentId, request.id, request.neededUntil, request.neededFrom],
    );
    const competingPending = competingRows.map(mapRequest);

    const deptRow = await db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loan_requests WHERE department = ? AND id != ? AND status IN ('approved', 'checked_out')",
      [request.department, request.id],
    );

    const overdueRow = await db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM loan_requests WHERE lower(requester_email) = lower(?) AND status = 'checked_out' AND needed_until < ?",
      [request.requesterEmail, today],
    );

    return {
      overlappingBookings,
      competingPending,
      peakCommitted,
      totalQuantity: equipment.total_quantity,
      exceedsStock: peakCommitted + request.quantity > equipment.total_quantity,
      equipmentStatus: equipment.status,
      equipmentStatusNote: equipment.status_note,
      departmentActiveCount: deptRow ? deptRow.n : 0,
      requesterOverdueCount: overdueRow ? overdueRow.n : 0,
    };
  } finally {
    await db.close();
  }
}

/** Quick boolean used to flag rows in the Coordinator's queue. */
export function hasWarnings(report: ConflictReport): boolean {
  return report.exceedsStock || report.equipmentStatus !== "active" || report.requesterOverdueCount > 0;
}

// ------------------------------------------------------------------ writes

async function addEvent(
  db: Database,
  requestId: number,
  action: RequestEvent["action"],
  actor: string,
  note: string | null,
): Promise<void> {
  await db.run("INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)", [
    requestId,
    action,
    actor,
    note,
    nowIso(),
  ]);
}

export async function createRequest(input: NewLoanRequestInput): Promise<{ id: number; trackingCode: string }> {
  const db = await openDB();
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateTrackingCode();
      const existing = await db.get("SELECT 1 FROM loan_requests WHERE tracking_code = ?", [code]);
      if (existing) continue;

      const now = nowIso();
      const result = await db.run(
        `INSERT INTO loan_requests (tracking_code, requester_name, requester_email, department, equipment_id,
          quantity, purpose, needed_from, needed_until, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
        [
          code,
          input.requesterName,
          input.requesterEmail,
          input.department,
          input.equipmentId,
          input.quantity,
          input.purpose,
          input.neededFrom,
          input.neededUntil,
          now,
          now,
        ],
      );
      const id = Number(result.lastID);
      await addEvent(db, id, "submitted", input.requesterName, null);
      return { id, trackingCode: code };
    }
    throw new Error("Could not generate a unique tracking code");
  } finally {
    await db.close();
  }
}

/**
 * Each transition only succeeds if the request is currently in the expected
 * state (WHERE status = ...). This blocks invalid jumps such as returning
 * something that was never picked up, and makes double-clicks harmless.
 */
async function transition(
  id: number,
  from: LoanStatus[],
  setSql: string,
  params: (string | number | null)[],
  event: { action: RequestEvent["action"]; actor: string; note: string | null },
): Promise<boolean> {
  const db = await openDB();
  try {
    const placeholders = from.map(() => "?").join(", ");
    const result = await db.run(
      `UPDATE loan_requests SET ${setSql}, updated_at = ? WHERE id = ? AND status IN (${placeholders})`,
      [...params, nowIso(), id, ...from],
    );
    if (!result.changes || result.changes === 0) return false;
    await addEvent(db, id, event.action, event.actor, event.note);
    return true;
  } finally {
    await db.close();
  }
}

export async function approveRequest(id: number, actor: string, note: string | null): Promise<boolean> {
  return transition(
    id,
    ["pending"],
    "status = 'approved', decision_reason = ?, decided_by = ?, decided_at = ?",
    [note, actor, nowIso()],
    { action: "approved", actor, note },
  );
}

export async function denyRequest(id: number, actor: string, reason: string): Promise<boolean> {
  return transition(
    id,
    ["pending"],
    "status = 'denied', decision_reason = ?, decided_by = ?, decided_at = ?",
    [reason, actor, nowIso()],
    { action: "denied", actor, note: reason },
  );
}

export async function cancelRequest(id: number, actor: string, reason: string): Promise<boolean> {
  return transition(
    id,
    ["pending", "approved"],
    "status = 'cancelled', decision_reason = ?, decided_by = ?, decided_at = ?",
    [reason, actor, nowIso()],
    { action: "cancelled", actor, note: reason },
  );
}

export async function checkOutRequest(id: number, actor: string, note: string | null): Promise<boolean> {
  return transition(
    id,
    ["approved"],
    "status = 'checked_out', checked_out_by = ?, checked_out_at = ?, depot_notes = COALESCE(?, depot_notes)",
    [actor, nowIso(), note],
    { action: "checked_out", actor, note },
  );
}

export async function returnRequest(id: number, actor: string, note: string | null): Promise<boolean> {
  return transition(
    id,
    ["checked_out"],
    `status = 'returned', returned_by = ?, returned_at = ?,
     depot_notes = CASE WHEN ? IS NULL THEN depot_notes
                        WHEN depot_notes IS NULL THEN ?
                        ELSE depot_notes || char(10) || ? END`,
    [actor, nowIso(), note, note, note],
    { action: "returned", actor, note },
  );
}
