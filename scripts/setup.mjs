/**
 * Setup script: creates the SQLite database, applies the schema and seeds it.
 *
 *   npm run setup
 *
 * WARNING: this recreates data/loans.db from scratch every time it runs.
 * It also creates .env.local with a random NEXTAUTH_SECRET if one is missing.
 */
import sqlite3 from "sqlite3";
import { open } from "sqlite";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const dbPath = path.join(dataDir, "loans.db");

function todayLocal() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Toronto",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function stamp(daysFromNow, hour = 10) {
  const d = new Date(`${addDays(todayLocal(), daysFromNow)}T${String(hour).padStart(2, "0")}:00:00-05:00`);
  return d.toISOString();
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading
function trackingCode() {
  let code = "EQ-";
  for (let i = 0; i < 6; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

async function setup() {
  // ---------------------------------------------------------------- env file
  const envPath = path.join(root, ".env.local");
  if (!fs.existsSync(envPath)) {
    const secret = crypto.randomBytes(32).toString("base64");
    fs.writeFileSync(envPath, `NEXTAUTH_SECRET=${secret}\nNEXTAUTH_URL=http://localhost:3000\n`);
    console.log("Created .env.local with a random NEXTAUTH_SECRET");
  }

  // ---------------------------------------------------------------- database
  fs.mkdirSync(dataDir, { recursive: true });
  for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }

  const db = await open({
    filename: dbPath,
    driver: sqlite3.Database,
  });

  await db.exec("PRAGMA foreign_keys = ON;");
  await db.exec(fs.readFileSync(path.join(root, "db", "schema.sql"), "utf8"));
  console.log(`Created database at ${path.relative(root, dbPath)}`);

  const now = new Date().toISOString();

  // ---------------------------------------------------------------- settings
  await db.run("INSERT INTO settings (id, api_enabled, updated_at, updated_by) VALUES (1, 1, ?, 'setup script')", [now]);

  // ---------------------------------------------------------------- users
  const users = [
    { username: "coordinator", password: "coordinator123", displayName: "Denise Moreau", role: "coordinator" },
    { username: "depot", password: "depot123", displayName: "Alex Kim", role: "depot" },
    { username: "depot2", password: "depot123", displayName: "Sam Rivera", role: "depot" },
  ];
  for (const u of users) {
    const hashed = await bcrypt.hash(u.password, 10);
    await db.run(
      "INSERT INTO users (username, password_hash, display_name, role, created_at) VALUES (?, ?, ?, ?, ?)",
      [u.username, hashed, u.displayName, u.role, now],
    );
  }

  // ---------------------------------------------------------------- equipment
  const equipment = [
    ["HDMI Projector", "Projection & Display", "Portable 1080p projector with HDMI and USB-C cables.", 2, "active", null],
    ["Wireless Microphone", "Audio", "Handheld wireless mic with receiver. Request 2 for panels.", 4, "active", null],
    ["Tripod + DSLR Camera Kit", "Photo & Video", "DSLR body, 18-55mm lens, tripod, 2 batteries, 64GB SD card.", 1, "active", null],
    ["Laptop Cart (10 units)", "Computing", "Locking charging cart with 10 Windows laptops.", 2, "active", null],
    ["Portable PA Speaker", "Audio", "Battery-powered PA speaker with one wired mic input.", 1, "active", null],
    ["Zoom Conference Kit", "Video Conferencing", "Webcam, speakerphone and 55\" display on a rolling stand.", 1, "active", null],
    ["Whiteboard on Wheels", "Furniture & Presentation", "Double-sided mobile whiteboard with markers.", 2, "active", null],
    ["Extension Cord (25 ft)", "Power & Cables", "Heavy-duty 25 ft extension cord with 3 outlets.", 4, "active", null],
    ["Document Camera", "Projection & Display", "USB document camera / visualiser.", 2, "maintenance", "Both units out for firmware repair until further notice."],
    ["Portable Projection Screen", "Projection & Display", "80\" tripod screen with carry case.", 3, "active", null],
  ];

  const equipmentId = {};
  for (const e of equipment) {
    const result = await db.run(
      "INSERT INTO equipment (name, category, description, total_quantity, status, status_note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [...e, now],
    );
    equipmentId[e[0]] = result.lastID;
  }

  // ---------------------------------------------------------------- sample requests
  const T = todayLocal();
  const COORD = "Denise Moreau";
  const DEPOT = "Alex Kim";
  const samples = [
    {
      name: "Tunde Okafor", email: "tunde.okafor@mohawkcollege.ca", dept: "Business",
      item: "HDMI Projector", qty: 1, purpose: "Guest lecture in BUSN-201", from: -20, until: -20,
      status: "returned", created: -24, decided: -23, out: -20, back: -20, reason: "Available - approved.",
    },
    {
      name: "Marcus Chen", email: "marcus.chen@mohawkcollege.ca", dept: "Media Studies",
      item: "Tripod + DSLR Camera Kit", qty: 1, purpose: "Student film project (MEDA-110 final)", from: -14, until: -4,
      status: "returned", created: -16, decided: -15, out: -14, back: -2, reason: null,
      depotNotes: "Returned 2 days late, no damage.",
    },
    {
      name: "Ravi Patel", email: "ravi.patel@mohawkcollege.ca", dept: "Engineering Technology",
      item: "Laptop Cart (10 units)", qty: 2, purpose: "New hire onboarding week", from: -10, until: -6,
      status: "denied", created: -12, decided: -11, reason: "No stock - both carts were already booked that week.",
    },
    {
      name: "Amara Beaulieu", email: "amara.beaulieu@mohawkcollege.ca", dept: "Student Services",
      item: "Portable PA Speaker", qty: 1, purpose: "Winter carnival", from: -3, until: -1,
      status: "checked_out", created: -8, decided: -7, out: -3, reason: null,
      depotNotes: "Carnival ran late, requester expects to return it Monday.",
    },
    {
      name: "Jordan Whitmore", email: "jordan.whitmore@mohawkcollege.ca", dept: "Athletics",
      item: "Zoom Conference Kit", qty: 1, purpose: "Recruiting call with a transfer student", from: 0, until: 2,
      status: "checked_out", created: -4, decided: -3, out: 0, reason: null,
    },
    {
      name: "Marcus Chen", email: "marcus.chen@mohawkcollege.ca", dept: "Media Studies",
      item: "Tripod + DSLR Camera Kit", qty: 1, purpose: "Follow-up shoot for student film", from: 2, until: 6,
      status: "approved", created: -2, decided: -1, reason: "Approved - please return on time this round.",
    },
    {
      name: "Sofia Lindqvist", email: "sofia.lindqvist@mohawkcollege.ca", dept: "Nursing",
      item: "Tripod + DSLR Camera Kit", qty: 1, purpose: "Recording skills demo for accreditation", from: 4, until: 12,
      status: "pending", created: -1,
    },
    {
      name: "Katarina Novak", email: "katarina.novak@mohawkcollege.ca", dept: "Business",
      item: "Wireless Microphone", qty: 2, purpose: "Panel discussion in the Collaboratory", from: 5, until: 5,
      status: "pending", created: 0,
    },
    {
      name: "Tunde Okafor", email: "tunde.okafor@mohawkcollege.ca", dept: "Business",
      item: "HDMI Projector", qty: 1, purpose: "Third guest lecture (recurring series)", from: 7, until: 7,
      status: "pending", created: 0,
    },
  ];

  const codes = [];
  for (const s of samples) {
    const code = trackingCode();
    const decidedAt = s.decided !== undefined ? stamp(s.decided, 11) : null;
    const outAt = s.out !== undefined ? stamp(s.out, 9) : null;
    const backAt = s.back !== undefined ? stamp(s.back, 15) : null;
    const createdAt = stamp(s.created, 8);
    const updatedAt = backAt ?? outAt ?? decidedAt ?? createdAt;

    const result = await db.run(
      `INSERT INTO loan_requests (
        tracking_code, requester_name, requester_email, department, equipment_id, quantity, purpose,
        needed_from, needed_until, status, decision_reason, decided_by, decided_at,
        checked_out_by, checked_out_at, returned_by, returned_at, depot_notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        code, s.name, s.email, s.dept, equipmentId[s.item], s.qty, s.purpose,
        addDays(T, s.from), addDays(T, s.until), s.status,
        s.reason ?? null, decidedAt ? COORD : null, decidedAt,
        outAt ? DEPOT : null, outAt, backAt ? DEPOT : null, backAt,
        s.depotNotes ?? null, createdAt, updatedAt,
      ],
    );
    const id = result.lastID;
    await db.run(
      "INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)",
      [id, "submitted", s.name, null, createdAt],
    );
    if (decidedAt) {
      await db.run(
        "INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)",
        [id, s.status === "denied" ? "denied" : "approved", COORD, s.reason ?? null, decidedAt],
      );
    }
    if (outAt) {
      await db.run(
        "INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)",
        [id, "checked_out", DEPOT, null, outAt],
      );
    }
    if (backAt) {
      await db.run(
        "INSERT INTO request_events (request_id, action, actor, note, created_at) VALUES (?, ?, ?, ?, ?)",
        [id, "returned", DEPOT, s.depotNotes ?? null, backAt],
      );
    }
    codes.push(`  ${code}  ${s.status.padEnd(12)} ${s.name} - ${s.item}`);
  }

  await db.close();

  console.log(`Seeded ${users.length} staff accounts, ${equipment.length} equipment items, ${samples.length} sample requests.\n`);
  console.log("Test accounts:");
  console.log("  Coordinator   username: coordinator   password: coordinator123");
  console.log("  Depot Staff   username: depot         password: depot123   (also depot2 / depot123)\n");
  console.log("Sample tracking codes:");
  console.log(codes.join("\n"));
  console.log("\nDone. Run `npm run dev` and open http://localhost:3000");
}

setup().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
