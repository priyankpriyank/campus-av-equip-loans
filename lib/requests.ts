import crypto from "node:crypto";
import { getDb, nowIso } from "./db";
import { addDays, localDateOf, todayLocal } from "./dates";
import type {
  ConflictReport,
  EquipmentStatus,
  LoanRequest,
  LoanStatus,
  NewLoanRequestInput,
  PublicLoanRequest,
  RequestEvent,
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
export function isOverdue(r: Pick<LoanRequest, "status" | "neededUntil">, today = todayLocal()): boolean {
  return r.status === "checked_out" && r.neededUntil < today;
}

/** Returned after the agreed date (the spreadsheet's "Returned late" status). */
export function wasReturnedLate(r: Pick<LoanRequest, "status" | "neededUntil" | "returnedAt">): boolean {
  return r.status === "returned" && !!r.returnedAt && localDateOf(r.returnedAt) > r.neededUntil;
}

// ------------------------------------------------------------------ tracking codes

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading

export function generateTrackingCode(): string {
  const bytes = crypto.randomBytes(6);
  let code = "EQ-";
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length];
  return code;
}

export const TRACKING_CODE_PATTERN = /^EQ-[A-HJ-NP-Z2-9]{6}$/;

export function normaliseTrackingCode(input: string): string {
  const cleaned = input.trim().toUpperCase().replace(/\s+/g, "");
  return cleaned.startsWith("EQ-") ? cleaned : cleaned.startsWith("EQ") ? `EQ-${cleaned.slice(2)}` : `EQ-${cleaned}`;
}

// ------------------------------------------------------------------ reads

export function getRequestById(id: number): LoanRequest | null {
  const row = getDb().prepare(`${SELECT_REQUEST} WHERE r.id = ?`).get(id) as LoanRequestRow | undefined;
  return row ? mapRequest(row) : null;
}

export function getRequestByCode(code: string): LoanRequest | null {
  const row = getDb().prepare(`${SELECT_REQUEST} WHERE r.tracking_code = ?`).get(code) as LoanRequestRow | undefined;
  return row ? mapRequest(row) : null;
}

/** Privacy-safe version for the public status page (no email, abbreviated name). */
export function toPublicRequest(r: LoanRequest): PublicLoanRequest {
  const { requesterEmail: _email, requesterName, ...rest } = r;
  void _email;
  const parts = requesterName.trim().split(/\s+/);
  const display = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
  return { ...rest, requesterDisplayName: display };
}

/** Most recently submitted tracking codes, used by generateStaticParams. */
export function getRecentTrackingCodes(limit: number): string[] {
  return (
    getDb().prepare("SELECT tracking_code FROM loan_requests ORDER BY created_at DESC, id DESC LIMIT ?").all(limit) as {
      tracking_code: string;
    }[]
  ).map((r) => r.tracking_code);
}

export function listRequests(statuses?: LoanStatus[]): LoanRequest[] {
  const db = getDb();
  if (statuses && statuses.length) {
    const placeholders = statuses.map(() => "?").join(", ");
    return (
      db
        .prepare(`${SELECT_REQUEST} WHERE r.status IN (${placeholders}) ORDER BY r.needed_from, r.created_at`)
        .all(...statuses) as LoanRequestRow[]
    ).map(mapRequest);
  }
  return (db.prepare(`${SELECT_REQUEST} ORDER BY r.created_at DESC`).all() as LoanRequestRow[]).map(mapRequest);
}

export function getEvents(requestId: number): RequestEvent[] {
  return (
    getDb()
      .prepare(
        "SELECT id, request_id, action, actor, note, created_at FROM request_events WHERE request_id = ? ORDER BY created_at, id",
      )
      .all(requestId) as {
      id: number;
      request_id: number;
      action: RequestEvent["action"];
      actor: string;
      note: string | null;
      created_at: string;
    }[]
  ).map((e) => ({
    id: e.id,
    requestId: e.request_id,
    action: e.action,
    actor: e.actor,
    note: e.note,
    createdAt: e.created_at,
  }));
}

export function countByStatus(): Record<LoanStatus | "overdue", number> {
  const counts: Record<LoanStatus | "overdue", number> = {
    pending: 0,
    approved: 0,
    denied: 0,
    checked_out: 0,
    returned: 0,
    cancelled: 0,
    overdue: 0,
  };
  const rows = getDb().prepare("SELECT status, COUNT(*) AS n FROM loan_requests GROUP BY status").all() as {
    status: LoanStatus;
    n: number;
  }[];
  for (const r of rows) counts[r.status] = r.n;
  counts.overdue = (
    getDb()
      .prepare("SELECT COUNT(*) AS n FROM loan_requests WHERE status = 'checked_out' AND needed_until < ?")
      .get(todayLocal()) as { n: number }
  ).n;
  return counts;
}

// ------------------------------------------------------------------ decision support

/**
 * Builds the information the Coordinator sees next to a pending request.
 * This only REPORTS potential problems; it never approves or denies anything.
 */
export function getConflictReport(request: LoanRequest): ConflictReport {
  const db = getDb();
  const today = todayLocal();
  const equipment = db
    .prepare("SELECT total_quantity, status, status_note FROM equipment WHERE id = ?")
    .get(request.equipmentId) as { total_quantity: number; status: EquipmentStatus; status_note: string | null };

  // Bookings that hold units: approved ones for their date range, and checked-out ones
  // until they actually come back (an overdue item still blocks the shelf).
  const holding = (
    db
      .prepare(`${SELECT_REQUEST} WHERE r.equipment_id = ? AND r.id != ? AND r.status IN ('approved', 'checked_out')`)
      .all(request.equipmentId, request.id) as LoanRequestRow[]
  ).map(mapRequest);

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

  const competingPending = (
    db
      .prepare(
        `${SELECT_REQUEST} WHERE r.equipment_id = ? AND r.id != ? AND r.status = 'pending'
         AND r.needed_from <= ? AND r.needed_until >= ? ORDER BY r.created_at`,
      )
      .all(request.equipmentId, request.id, request.neededUntil, request.neededFrom) as LoanRequestRow[]
  ).map(mapRequest);

  const departmentActiveCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM loan_requests WHERE department = ? AND id != ? AND status IN ('approved', 'checked_out')",
      )
      .get(request.department, request.id) as { n: number }
  ).n;

  const requesterOverdueCount = (
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM loan_requests WHERE lower(requester_email) = lower(?) AND status = 'checked_out' AND needed_until < ?",
      )
      .get(request.requesterEmail, today) as { n: number }
  ).n;

  return {
    overlappingBookings,
    competingPending,
    peakCommitted,
    totalQuantity: equipment.total_quantity,
    exceedsStock: peakCommitted + request.quantity > equipment.total_quantity,
    equipmentStatus: equipment.status,
    equipmentStatusNote: equipment.status_note,
    departmentActiveCount,
    requesterOverdueCount,
  };
}

/** Quick boolean used to flag rows in the Coordinator's queue. */
export function hasWarnings(report: ConflictReport): boolean {
  return report.exceedsStock || report.equipmentStatus !== "active" || report.requesterOverdueCount > 0;
}

// ------------------------------------------------------------------ writes

function addEvent(requestId: number, action: RequestEvent["action"], actor: string, note: string | null) {
  getDb()
    .prepare("INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(requestId, action, actor, note, nowIso());
}

export function createRequest(input: NewLoanRequestInput): { id: number; trackingCode: string } {
  const db = getDb();
  const insert = db.prepare(`
    INSERT INTO loan_requests (tracking_code, requester_name, requester_email, department, equipment_id,
      quantity, purpose, needed_from, needed_until, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`);

  const tx = db.transaction(() => {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = generateTrackingCode();
      if (db.prepare("SELECT 1 FROM loan_requests WHERE tracking_code = ?").get(code)) continue;
      const now = nowIso();
      const info = insert.run(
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
      );
      const id = Number(info.lastInsertRowid);
      addEvent(id, "submitted", input.requesterName, null);
      return { id, trackingCode: code };
    }
    throw new Error("Could not generate a unique tracking code");
  });
  return tx();
}

/**
 * Each transition only succeeds if the request is currently in the expected
 * state (WHERE status = ...). This blocks invalid jumps such as returning
 * something that was never picked up, and makes double-clicks harmless.
 */
function transition(
  id: number,
  from: LoanStatus[],
  setSql: string,
  params: unknown[],
  event: { action: RequestEvent["action"]; actor: string; note: string | null },
): boolean {
  const db = getDb();
  const placeholders = from.map(() => "?").join(", ");
  const tx = db.transaction(() => {
    const info = db
      .prepare(`UPDATE loan_requests SET ${setSql}, updated_at = ? WHERE id = ? AND status IN (${placeholders})`)
      .run(...params, nowIso(), id, ...from);
    if (info.changes === 0) return false;
    addEvent(id, event.action, event.actor, event.note);
    return true;
  });
  return tx();
}

export function approveRequest(id: number, actor: string, note: string | null): boolean {
  return transition(
    id,
    ["pending"],
    "status = 'approved', decision_reason = ?, decided_by = ?, decided_at = ?",
    [note, actor, nowIso()],
    { action: "approved", actor, note },
  );
}

export function denyRequest(id: number, actor: string, reason: string): boolean {
  return transition(
    id,
    ["pending"],
    "status = 'denied', decision_reason = ?, decided_by = ?, decided_at = ?",
    [reason, actor, nowIso()],
    { action: "denied", actor, note: reason },
  );
}

export function cancelRequest(id: number, actor: string, reason: string): boolean {
  return transition(
    id,
    ["pending", "approved"],
    "status = 'cancelled', decision_reason = ?, decided_by = ?, decided_at = ?",
    [reason, actor, nowIso()],
    { action: "cancelled", actor, note: reason },
  );
}

export function checkOutRequest(id: number, actor: string, note: string | null): boolean {
  return transition(
    id,
    ["approved"],
    "status = 'checked_out', checked_out_by = ?, checked_out_at = ?, depot_notes = COALESCE(?, depot_notes)",
    [actor, nowIso(), note],
    { action: "checked_out", actor, note },
  );
}

export function returnRequest(id: number, actor: string, note: string | null): boolean {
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
