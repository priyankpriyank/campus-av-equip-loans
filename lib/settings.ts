import { openDB, nowIso } from "./db";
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
export async function getSettings(): Promise<AppSettings> {
  const db = await openDB();
  try {
    const row = await db.get<SettingsRow>("SELECT api_enabled, updated_at, updated_by FROM settings WHERE id = 1");
    if (!row) {
      // Defensive default if the row was somehow deleted: fail closed.
      return { apiEnabled: false, updatedAt: nowIso(), updatedBy: null };
    }
    return {
      apiEnabled: row.api_enabled === 1,
      updatedAt: row.updated_at,
      updatedBy: row.updated_by,
    };
  } finally {
    await db.close();
  }
}

export async function setApiEnabled(enabled: boolean, updatedBy: string): Promise<void> {
  const db = await openDB();
  try {
    await db.run(
      `INSERT INTO settings (id, api_enabled, updated_at, updated_by) VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET api_enabled = excluded.api_enabled,
         updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      [enabled ? 1 : 0, nowIso(), updatedBy],
    );
  } finally {
    await db.close();
  }
}
