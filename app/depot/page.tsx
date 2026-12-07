import type { Metadata } from "next";
import Link from "next/link";
import DepotActionForm from "@/components/depot/DepotActionForm";
import StatusBadge from "@/components/StatusBadge";
import { formatDate, formatDateTime, formatRange, todayLocal } from "@/lib/dates";
import { isOverdue, listRequests } from "@/lib/requests";

export const metadata: Metadata = { title: "Depot desk" };

export default async function DepotPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q: rawQ } = await searchParams;
  const q = typeof rawQ === "string" ? rawQ.trim().toLowerCase() : "";
  const today = todayLocal();

  const matches = (r: { trackingCode: string; requesterName: string; equipmentName: string; department: string }) =>
    !q || [r.trackingCode, r.requesterName, r.equipmentName, r.department].some((f) => f.toLowerCase().includes(q));

  const readyForPickup = (await listRequests(["approved"])).filter(matches);
  const checkedOut = (await listRequests(["checked_out"])).filter(matches);
  const overdueCount = checkedOut.filter((r) => isOverdue(r, today)).length;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Equipment Depot desk</h1>
          <p className="mt-1 text-sm text-slate-600">
            Hand out approved bookings and check items back in when returned. Approval decisions are made by the
            Equipment Coordinator.
          </p>
        </div>

        <form method="get" className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Filter by code, name or item…"
            className="input w-60"
            aria-label="Filter depot list"
          />
          <button type="submit" className="btn-secondary">Filter</button>
          {q && (
            <Link href="/depot" className="btn-secondary">Clear</Link>
          )}
        </form>
      </div>

      {/* Section 1: Approved and waiting for pickup */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Ready for pickup <span className="text-sm font-normal text-slate-500">({readyForPickup.length})</span>
        </h2>
        <div className="card overflow-x-auto p-0">
          {readyForPickup.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No approved requests waiting for pickup.</p>
          ) : (
            <table className="table-basic">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Requester</th>
                  <th>Equipment</th>
                  <th>Booked dates</th>
                  <th>Record pickup</th>
                </tr>
              </thead>
              <tbody>
                {readyForPickup.map((r) => (
                  <tr key={r.id}>
                    <td className="font-mono text-xs font-semibold">
                      <Link href={`/status/${r.trackingCode}`} className="text-brand underline">
                        {r.trackingCode}
                      </Link>
                    </td>
                    <td>
                      <p className="font-medium text-slate-900">{r.requesterName}</p>
                      <p className="text-xs text-slate-500">{r.department}</p>
                    </td>
                    <td>
                      <p className="font-medium text-slate-900">
                        {r.quantity} &times; {r.equipmentName}
                      </p>
                      {r.decisionReason && <p className="text-xs text-slate-500">Note: {r.decisionReason}</p>}
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-700">{formatRange(r.neededFrom, r.neededUntil)}</td>
                    <td>
                      <DepotActionForm
                        requestId={r.id}
                        kind="checkout"
                        early={r.neededFrom > today}
                        datesPassed={r.neededUntil < today}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Section 2: Checked out and awaiting return */}
      <section className="space-y-3">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Currently checked out <span className="text-sm font-normal text-slate-500">({checkedOut.length})</span>
          </h2>
          {overdueCount > 0 && (
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-semibold text-white">
              {overdueCount} overdue
            </span>
          )}
        </div>
        <div className="card overflow-x-auto p-0">
          {checkedOut.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-500">No equipment currently checked out.</p>
          ) : (
            <table className="table-basic">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Requester</th>
                  <th>Equipment</th>
                  <th>Due back</th>
                  <th>Record return</th>
                </tr>
              </thead>
              <tbody>
                {checkedOut.map((r) => {
                  const overdue = isOverdue(r, today);
                  return (
                    <tr key={r.id} className={overdue ? "bg-red-50/50" : undefined}>
                      <td className="font-mono text-xs font-semibold">
                        <Link href={`/status/${r.trackingCode}`} className="text-brand underline">
                          {r.trackingCode}
                        </Link>
                      </td>
                      <td>
                        <p className="font-medium text-slate-900">{r.requesterName}</p>
                        <p className="text-xs text-slate-500">{r.department}</p>
                      </td>
                      <td>
                        <p className="font-medium text-slate-900">
                          {r.quantity} &times; {r.equipmentName}
                        </p>
                        {r.checkedOutAt && (
                          <p className="text-xs text-slate-500">Picked up {formatDateTime(r.checkedOutAt)}</p>
                        )}
                        {r.depotNotes && <p className="text-xs italic text-slate-600">{r.depotNotes}</p>}
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        <p className={`font-medium ${overdue ? "text-red-700" : "text-slate-700"}`}>
                          {formatDate(r.neededUntil)}
                        </p>
                        <div className="mt-1">
                          <StatusBadge status={r.status} overdue={overdue} />
                        </div>
                      </td>
                      <td>
                        <DepotActionForm requestId={r.id} kind="return" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
