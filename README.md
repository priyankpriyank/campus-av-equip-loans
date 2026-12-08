# Campus AV & Equipment Loans

Web application replacing the manual spreadsheet-based campus equipment loan process for Mohawk College's Equipment Depot. Built with Next.js (App Router), TypeScript, Tailwind CSS, SQLite (`sqlite` + `sqlite3`), and NextAuth.js.

## Quick Start

Requires **Node.js 22+**.

```bash
# 1. Install dependencies
npm install

# 2. Create and seed the SQLite database (also generates .env.local if missing)
npm run setup

# 3. Run in development mode
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To run a production build instead:

```bash
npm run build
npm start
```

> **Note:** `npm run setup` recreates `data/loans.db` from scratch with fresh sample requests dated relative to today and prints the seeded tracking codes in the terminal.

## Test Accounts

Requesters do **not** need an account. Staff accounts created by `npm run setup`:

| Role | Username | Password | Display Name |
| --- | --- | --- | --- |
| Equipment Coordinator | `coordinator` | `coordinator123` | Denise Moreau |
| Equipment Depot Staff | `depot` | `depot123` | Alex Kim |
| Equipment Depot Staff | `depot2` | `depot123` | Sam Rivera |

## Key Routes

### Public (no login required)
- `/` — Landing page and overview of the 4-step loan lifecycle.
- `/equipment` — Public catalogue of borrowable equipment with live on-shelf counts (statically generated with time-based revalidation `revalidate = 300` plus on-demand revalidation via `revalidatePath`).
- `/request` — Client-component request form with 9 validation checks (shared with the `submitLoanRequest` server action). Returns a tracking code (`EQ-XXXXXX`).
- `/status` & `/status/[code]` — Public status lookup using a dynamic route segment and `generateStaticParams` for the most recent requests, showing a lifecycle stepper and audit timeline.

### Staff (login required, role-gated)
- `/login` — Credentials sign-in backed by SQLite + `bcryptjs` and NextAuth JWT sessions carrying the user's `role`.
- `/coordinator` — Coordinator dashboard with status tabs (`pending`, `overdue`, `active`, `returned`, `denied`, `all`) and conflict indicators.
- `/coordinator/requests/[id]` — Request review page with an advisory conflict/context report (stock overlap, maintenance status, department active count, requester overdue count) and explicit Approve/Deny/Cancel controls.
- `/coordinator/equipment` — Add new equipment, adjust owned quantities, or set items to `maintenance` / `retired`.
- `/coordinator/settings` — Enable or disable the read-only JSON API endpoints.
- `/depot` — Depot Staff desk for recording pickups (`approved` → `checked_out`) and returns (`checked_out` → `returned`) with optional condition/pickup notes.

### Read-Only API (for hypothetical external integrations)
- `GET /api/equipment` — Full collection of borrowable equipment with live availability.
- `GET /api/equipment/search?q=...&category=...&status=...&available=true` — Filtered equipment search.
- Both endpoints check the `settings` table in SQLite and return HTTP `503` when disabled from `/coordinator/settings`.
