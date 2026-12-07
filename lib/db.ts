import sqlite3 from "sqlite3";
import { open, type Database } from "sqlite";
import fs from "node:fs";
import path from "node:path";

/**
 * Opens a connection to the SQLite database used by server components,
 * server actions, and API route handlers.
 */
const DB_PATH = path.join(process.cwd(), "data", "loans.db");

export async function openDB(): Promise<Database> {
  if (!fs.existsSync(DB_PATH)) {
    throw new Error(`Database not found at ${DB_PATH}. Run "npm run setup" first to create and seed it.`);
  }
  const db = await open({
    filename: DB_PATH,
    driver: sqlite3.Database,
  });
  await db.exec("PRAGMA foreign_keys = ON;");
  return db;
}

/** Current timestamp as stored in the database. */
export function nowIso(): string {
  return new Date().toISOString();
}
