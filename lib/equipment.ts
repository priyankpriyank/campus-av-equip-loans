import { openDB, nowIso } from "./db";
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
export async function getEquipmentWithAvailability(includeRetired = false): Promise<EquipmentWithAvailability[]> {
  const db = await openDB();
  try {
    const sql = `${AVAILABILITY_SQL} ${includeRetired ? "" : "WHERE e.status != 'retired'"} ORDER BY e.category, e.name`;
    const rows = await db.all<EquipmentRow[]>(sql);
    return rows.map(withAvailability);
  } finally {
    await db.close();
  }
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
export async function searchEquipment(filter: EquipmentFilter): Promise<EquipmentWithAvailability[]> {
  const q = filter.q?.trim().toLowerCase();
  const category = filter.category?.trim().toLowerCase();
  const status = filter.status?.trim().toLowerCase();
  const items = await getEquipmentWithAvailability(status === "retired");
  return items.filter((e) => {
    if (q && ![e.name, e.category, e.description].some((f) => f.toLowerCase().includes(q))) return false;
    if (category && e.category.toLowerCase() !== category) return false;
    if (status && e.status !== status) return false;
    if (filter.availableOnly && e.availableNow < 1) return false;
    return true;
  });
}

/** Items a requester is allowed to ask for (anything not retired). */
export async function getRequestableEquipment(): Promise<Equipment[]> {
  const db = await openDB();
  try {
    const rows = await db.all<EquipmentRow[]>(
      "SELECT * FROM equipment WHERE status != 'retired' ORDER BY category, name",
    );
    return rows.map(mapEquipment);
  } finally {
    await db.close();
  }
}

export async function getEquipmentById(id: number): Promise<Equipment | null> {
  const db = await openDB();
  try {
    const row = await db.get<EquipmentRow>("SELECT * FROM equipment WHERE id = ?", [id]);
    return row ? mapEquipment(row) : null;
  } finally {
    await db.close();
  }
}

export async function getCategories(): Promise<string[]> {
  const db = await openDB();
  try {
    const rows = await db.all<{ category: string }[]>("SELECT DISTINCT category FROM equipment ORDER BY category");
    return rows.map((r) => r.category);
  } finally {
    await db.close();
  }
}

export async function createEquipment(input: {
  name: string;
  category: string;
  description: string;
  totalQuantity: number;
}): Promise<number> {
  const db = await openDB();
  try {
    const result = await db.run(
      "INSERT INTO equipment (name, category, description, total_quantity, status, created_at) VALUES (?, ?, ?, ?, 'active', ?)",
      [input.name, input.category, input.description, input.totalQuantity, nowIso()],
    );
    return Number(result.lastID);
  } finally {
    await db.close();
  }
}

export async function updateEquipment(
  id: number,
  input: { totalQuantity: number; status: EquipmentStatus; statusNote: string | null },
): Promise<void> {
  const db = await openDB();
  try {
    await db.run("UPDATE equipment SET total_quantity = ?, status = ?, status_note = ? WHERE id = ?", [
      input.totalQuantity,
      input.status,
      input.statusNote,
      id,
    ]);
  } finally {
    await db.close();
  }
}

export async function equipmentNameExists(name: string): Promise<boolean> {
  const db = await openDB();
  try {
    const row = await db.get("SELECT 1 FROM equipment WHERE lower(name) = lower(?)", [name.trim()]);
    return Boolean(row);
  } finally {
    await db.close();
  }
}
