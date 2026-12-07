import type { Metadata } from "next";
import ApiToggleForm from "@/components/coordinator/ApiToggleForm";
import { formatDateTime } from "@/lib/dates";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "API & Settings" };
export const dynamic = "force-dynamic";

const ENDPOINTS = [
  ["/api/equipment", "Returns the full list of borrowable equipment with live on-shelf counts."],
  ["/api/equipment/search?q=mic", "Searches equipment by keyword across name, category and description."],
  ["/api/equipment/search?category=Audio", "Filters equipment by category."],
  ["/api/equipment/search?available=true", "Returns only items with at least one unit currently on the shelf."],
] as const;

export default function CoordinatorSettingsPage() {
  const settings = getSettings();

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">API &amp; Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Control the read-only JSON API intended for campus integrations such as a lobby display or self-service kiosk.
          The application&apos;s own pages talk to SQLite directly and continue to work even when the API is disabled.
        </p>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">Read-only Equipment API</h2>
        <ApiToggleForm apiEnabled={settings.apiEnabled} />
        <p className="border-t border-slate-100 pt-2 text-xs text-slate-500">
          Last changed {formatDateTime(settings.updatedAt)}
          {settings.updatedBy ? ` by ${settings.updatedBy}` : ""}.
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">Available endpoints</h2>
        <p className="text-xs text-slate-500">
          Open any link below in a new tab to test the live response (returns JSON data when enabled, or HTTP 503 when
          disabled).
        </p>
        <ul className="divide-y divide-slate-100 text-sm">
          {ENDPOINTS.map(([url, desc]) => (
            <li key={url} className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-xs font-semibold text-brand underline"
              >
                GET {url}
              </a>
              <span className="text-xs text-slate-600">{desc}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
