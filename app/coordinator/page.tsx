import type { Metadata } from "next";
import Link from "next/link";
import StatusBadge from "@/components/StatusBadge";
import { formatRange, todayLocal } from "@/lib/dates";
import { countByStatus, getConflictReport, hasWarnings, isOverdue, listRequests, wasReturnedLate } from "@/lib/requests";
import type { ConflictReport, LoanStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Coordinator dashboard" };

type FilterTab = "pending" | "overdue" | "active" | "all" | LoanStatus;

export default async function CoordinatorPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const { tab: rawTab } = await searchParams;
  const tab = (typeof rawTab === "string" ? rawTab : "pending") as FilterTab;
  const counts = await countByStatus();
  const today = todayLocal();

  let requests = [];
  if (tab === "pending") requests = await listRequests(["pending"]);
  else if (tab === "overdue") requests = (await listRequests(["checked_out"])).filter((r) => isOverdue(r, today));
  else if (tab === "active") requests = await listRequests(["approved", "checked_out"]);
  else if (tab === "all") requests = await listRequests();
  else requests = await listRequests([tab]);

  const conflictReports: { [requestId: number]: ConflictReport } = {};
  for (const r of requests) {
    if (r.status === "pending") {
      conflictReports[r.id] = await getConflictReport(r);
    }
  }

  const tabs: [FilterTab, string, number][] = [
    ["pending", "Pending review", counts.pending],
    ["overdue", "Overdue", counts.overdue],
    ["active", "Approved & out", counts.approved + counts.checked_out],
    ["returned", "Returned", counts.returned],
    ["denied", "Denied", counts.denied],
    ["all", "All requests", counts.pending + counts.approved + counts.checked_out + counts.returned + counts.denied + counts.cancelled],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Equipment Coordinator</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review incoming requests, check scheduling conflicts, and follow up on overdue returns.
          </p>
        </div>
      </div>

      {/* Summary counters */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href="/coordinator?tab=pending" className="card hover:border-amber-400">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Needs review</p>
          <p className="mt-1 text-3xl font-bold text-amber-700">{counts.pending}</p>
        </Link>
        <Link href="/coordinator?tab=overdue" className="card hover:border-red-400">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Overdue</p>
          <p className={`mt-1 text-3xl font-bold ${counts.overdue > 0 ? "text-red-600" : "text-slate-800"}`}>
            {counts.overdue}
          </p>
        </Link>
        <Link href="/coordinator?tab=active" className="card hover:border-sky-400">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Awaiting pickup</p>
          <p className="mt-1 text-3xl font-bold text-sky-700">{counts.approved}</p>
        </Link>
        <Link href="/coordinator?tab=active" className="card hover:border-indigo-400">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Checked out</p>
          <p className="mt-1 text-3xl font-bold text-indigo-700">{counts.checked_out}</p>
        </Link>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map(([key, label, n]) => {
          const active = tab === key;
          return (
            <Link
              key={key}
              href={`/coordinator?tab=${key}`}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                active ? "bg-brand text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {label} <span className={`ml-1 text-xs ${active ? "text-white/80" : "text-slate-500"}`}>({n})</span>
            </Link>
          );
        })}
      </div>

      {/* Request table */}
      <div className="card overflow-x-auto p-0">
        {requests.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500">No requests in this view.</p>
        ) : (
          <table className="table-basic">
            <thead>
              <tr>
                <th>Code</th>
                <th>Requester</th>
                <th>Equipment</th>
                <th>Dates</th>
                <th>Status / Flags</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((r) => {
                const overdue = isOverdue(r, today);
                const late = wasReturnedLate(r);
                const report = conflictReports[r.id] ?? null;
                const flagged = report ? hasWarnings(report) : false;

                return (
                  <tr key={r.id} className={overdue ? "bg-red-50/50" : undefined}>
                    <td className="font-mono text-xs font-semibold text-slate-800">{r.trackingCode}</td>
                    <td>
                      <p className="font-medium text-slate-900">{r.requesterName}</p>
                      <p className="text-xs text-slate-500">{r.department}</p>
                    </td>
                    <td>
                      <p className="font-medium text-slate-900">
                        {r.quantity} &times; {r.equipmentName}
                      </p>
                      <p className="line-clamp-1 max-w-xs text-xs text-slate-500">{r.purpose}</p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-700">{formatRange(r.neededFrom, r.neededUntil)}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={r.status} overdue={overdue} returnedLate={late} />
                        {flagged && (
                          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">
                            {report?.exceedsStock
                              ? "Scheduling conflict"
                              : report?.equipmentStatus !== "active"
                                ? "Item in maintenance"
                                : "Requester has overdue loan"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-right">
                      <Link
                        href={`/coordinator/requests/${r.id}`}
                        className={r.status === "pending" ? "btn-primary py-1.5 text-xs" : "btn-secondary py-1.5 text-xs"}
                      >
                        {r.status === "pending" ? "Review" : "Details"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
