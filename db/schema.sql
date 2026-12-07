-- Campus AV & Equipment Loans - database schema (SQLite)
-- Applied by `npm run setup` (scripts/setup.mjs).

PRAGMA foreign_keys = ON;

-- Staff accounts. Requesters do NOT have accounts.
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE,
  password_hash TEXT    NOT NULL,
  display_name  TEXT    NOT NULL,
  role          TEXT    NOT NULL CHECK (role IN ('coordinator', 'depot')),
  created_at    TEXT    NOT NULL
);

-- Borrowable items. One row per item TYPE with a quantity, instead of the
-- spreadsheet's "2x Wireless Mic" / "Extension Cords x4" free text.
CREATE TABLE IF NOT EXISTS equipment (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  name           TEXT    NOT NULL UNIQUE,
  category       TEXT    NOT NULL,
  description    TEXT    NOT NULL DEFAULT '',
  total_quantity INTEGER NOT NULL CHECK (total_quantity >= 0),
  status         TEXT    NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'retired')),
  status_note    TEXT,
  created_at     TEXT    NOT NULL
);

-- Loan requests. Replaces the "Loan Tracker" sheet. A single status column
-- replaces the conflicting Status / Picked Up? / Returned? columns.
CREATE TABLE IF NOT EXISTS loan_requests (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_code   TEXT    NOT NULL UNIQUE,
  requester_name  TEXT    NOT NULL,
  requester_email TEXT    NOT NULL,
  department      TEXT    NOT NULL,
  equipment_id    INTEGER NOT NULL REFERENCES equipment(id),
  quantity        INTEGER NOT NULL CHECK (quantity >= 1),
  purpose         TEXT    NOT NULL,
  needed_from     TEXT    NOT NULL,              -- YYYY-MM-DD
  needed_until    TEXT    NOT NULL,              -- YYYY-MM-DD
  status          TEXT    NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'approved', 'denied', 'checked_out', 'returned', 'cancelled')),
  decision_reason TEXT,
  decided_by      TEXT,
  decided_at      TEXT,
  checked_out_by  TEXT,
  checked_out_at  TEXT,
  returned_by     TEXT,
  returned_at     TEXT,
  depot_notes     TEXT,
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  CHECK (needed_until >= needed_from)
);

CREATE INDEX IF NOT EXISTS idx_requests_status    ON loan_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_equipment ON loan_requests(equipment_id, needed_from, needed_until);

-- History of every action taken on a request (who did what, when).
-- Addresses the doc's "known limitation" that status could only be confirmed
-- by asking the Coordinator, and that updates were not always recorded.
CREATE TABLE IF NOT EXISTS request_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES loan_requests(id) ON DELETE CASCADE,
  action     TEXT    NOT NULL,
  actor      TEXT    NOT NULL,
  note       TEXT,
  created_at TEXT    NOT NULL
);

-- Single-row, app-wide settings (the API on/off switch lives here).
CREATE TABLE IF NOT EXISTS settings (
  id          INTEGER PRIMARY KEY CHECK (id = 1),
  api_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at  TEXT    NOT NULL,
  updated_by  TEXT
);
