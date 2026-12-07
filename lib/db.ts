import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

/**
 * Shared SQLite connection used by server components, server actions and
 * API route handlers. Cached on globalThis so Next.js dev hot-reloads
 * don't open a new file handle on every change.
 */
const DB_PATH = path.join(process.cwd(), "data", "loans.db");

const globalForDb = globalThis as unknown as { __loansDb?: Database.Database };

export function getDb(): Database.Database {
  if (globalForDb.__loansDb) return globalForDb.__loansDb;
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database not found at ${DB_PATH}. Run "npm run setup" first to create and seed it.`);
  }
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  globalForDb.__loansDb = db;
  return db;
}

/** Current timestamp as stored in the database. */
export function nowIso(): string {
  return new Date().toISOString();
}
