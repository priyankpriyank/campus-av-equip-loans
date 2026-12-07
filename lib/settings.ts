import { getDb, nowIso } from "./db";
import type { AppSettings } from "./types";

interface SettingsRow {
  api_enabled: number;
  updated_at: string;
  updated_by: string | null;
}

/**
 * Reads the single-row settings table. Used by the Coordinator's settings
 * page AND by every API route handler before it responds.
 */
export function getSettings(): AppSettings {
  const row = getDb().prepare("SELECT api_enabled, updated_at, updated_by FROM settings WHERE id = 1").get() as
    | SettingsRow
    | undefined;
  if (!row) {
    // Defensive default if the row was somehow deleted: fail closed.
    return { apiEnabled: false, updatedAt: nowIso(), updatedBy: null };
  }
  return { apiEnabled: row.api_enabled === 1, updatedAt: row.updated_at, updatedBy: row.updated_by };
}

export function setApiEnabled(enabled: boolean, updatedBy: string): void {
  getDb()
    .prepare(
      `INSERT INTO settings (id, api_enabled, updated_at, updated_by) VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET api_enabled = excluded.api_enabled,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .run(enabled ? 1 : 0, nowIso(), updatedBy);
}
