import { getDb, nowIso } from "./db";
import type { Equipment, EquipmentStatus, EquipmentWithAvailability } from "./types";

interface EquipmentRow {
  id: number;
  name: string;
  category: string;
  description: string;
  total_quantity: number;
  status: EquipmentStatus;
  status_note: string | null;
  created_at: string;
  checked_out_now?: number;
}

function mapEquipment(row: EquipmentRow): Equipment {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    totalQuantity: row.total_quantity,
    status: row.status,
    statusNote: row.status_note,
    createdAt: row.created_at,
  };
}

function withAvailability(row: EquipmentRow): EquipmentWithAvailability {
  const base = mapEquipment(row);
  const checkedOutNow = row.checked_out_now ?? 0;
  return {
    ...base,
    checkedOutNow,
    availableNow: base.status === "active" ? Math.max(0, base.totalQuantity - checkedOutNow) : 0,
  };
}

const AVAILABILITY_SQL = `
  SELECT e.*,
    COALESCE((SELECT SUM(r.quantity) FROM loan_requests r
              WHERE r.equipment_id = e.id AND r.status = 'checked_out'), 0) AS checked_out_now
  FROM equipment e`;

/** All equipment with live availability counts (retired items excluded unless asked for). */
export function getEquipmentWithAvailability(includeRetired = false): EquipmentWithAvailability[] {
  const sql = `${AVAILABILITY_SQL} ${includeRetired ? "" : "WHERE e.status != 'retired'"} ORDER BY e.category, e.name`;
  return (getDb().prepare(sql).all() as EquipmentRow[]).map(withAvailability);
}

export interface EquipmentFilter {
  /** Free-text match against name, category and description. */
  q?: string;
  /** Exact (case-insensitive) category match. */
  category?: string;
  /** Equipment status, e.g. "active" or "maintenance". */
  status?: string;
  /** If true, only items with at least one unit on the shelf right now. */
  availableOnly?: boolean;
}

/** Filtered equipment list, used by the search API endpoint. */
export function searchEquipment(filter: EquipmentFilter): EquipmentWithAvailability[] {
  const q = filter.q?.trim().toLowerCase();
  const category = filter.category?.trim().toLowerCase();
  const status = filter.status?.trim().toLowerCase();
  return getEquipmentWithAvailability(status === "retired").filter((e) => {
    if (q && ![e.name, e.category, e.description].some((f) => f.toLowerCase().includes(q))) return false;
    if (category && e.category.toLowerCase() !== category) return false;
    if (status && e.status !== status) return false;
    if (filter.availableOnly && e.availableNow < 1) return false;
    return true;
  });
}

/** Items a requester is allowed to ask for (anything not retired). */
export function getRequestableEquipment(): Equipment[] {
  const rows = getDb()
    .prepare("SELECT * FROM equipment WHERE status != 'retired' ORDER BY category, name")
    .all() as EquipmentRow[];
  return rows.map(mapEquipment);
}

export function getEquipmentById(id: number): Equipment | null {
  const row = getDb().prepare("SELECT * FROM equipment WHERE id = ?").get(id) as EquipmentRow | undefined;
  return row ? mapEquipment(row) : null;
}

export function getCategories(): string[] {
  return (getDb().prepare("SELECT DISTINCT category FROM equipment ORDER BY category").all() as { category: string }[]).map(
    (r) => r.category,
  );
}

export function createEquipment(input: {
  name: string;
  category: string;
  description: string;
  totalQuantity: number;
}): number {
  const info = getDb()
    .prepare(
      "INSERT INTO equipment (name, category, description, total_quantity, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)",
    )
    .run(input.name, input.category, input.description, input.totalQuantity, nowIso());
  return Number(info.lastInsertRowid);
}

export function updateEquipment(
  id: number,
  input: { totalQuantity: number; status: EquipmentStatus; statusNote: string | null },
): void {
  getDb()
    .prepare("UPDATE equipment SET total_quantity = ?, status = ?, status_note = ? WHERE id = ?")
    .run(input.totalQuantity, input.status, input.statusNote, id);
}

export function equipmentNameExists(name: string): boolean {
  return !!getDb().prepare("SELECT 1 FROM equipment WHERE lower(name) = lower(?)").get(name.trim());
}
