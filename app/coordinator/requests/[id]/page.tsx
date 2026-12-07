import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import CancelRequestForm from "@/components/coordinator/CancelRequestForm";
import DecisionForm from "@/components/coordinator/DecisionForm";
import RequestTimeline from "@/components/RequestTimeline";
import StatusBadge from "@/components/StatusBadge";
import { daysBetween, formatDateTime, formatRange, todayLocal } from "@/lib/dates";
import { getConflictReport, getEvents, getRequestById, isOverdue, wasReturnedLate } from "@/lib/requests";

export const metadata: Metadata = { title: "Review request" };
export const dynamic = "force-dynamic";

export default async function CoordinatorRequestDetailPage({ params }: PageProps<"/coordinator/requests/[id]">) {
  const { id: rawId } = await params;
  const id = Number(rawId);
  const request = Number.isInteger(id) ? getRequestById(id) : null;
  if (!request) notFound();

  const events = getEvents(request.id);
  const report = getConflictReport(request);
  const today = todayLocal();
  const overdue = isOverdue(request, today);
  const late = wasReturnedLate(request);
  const loanDays = daysBetween(request.neededFrom, request.neededUntil) + 1;

  const requiresAck = report.exceedsStock || report.equipmentStatus !== "active";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/coordinator" className="text-xs font-medium text-brand hover:underline">
            &larr; Back to requests
          </Link>
          <h1 className="mt-1 font-mono text-2xl font-bold tracking-wider text-slate-900">{request.trackingCode}</h1>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={request.status} overdue={overdue} returnedLate={late} size="lg" />
          <Link href={`/status/${request.trackingCode}`} className="btn-secondary text-xs">
            Public status page
          </Link>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 columns: request details + decision support + action */}
        <div className="space-y-6 lg:col-span-2">
          <section className="card">
            <h2 className="mb-3 font-semibold text-slate-900">Request details</h2>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase text-slate-500">Requester</dt>
                <dd className="font-medium text-slate-900">{request.requesterName}</dd>
                <dd className="text-xs text-slate-500">{request.requesterEmail}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Department</dt>
                <dd className="font-medium text-slate-900">{request.department}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Equipment</dt>
                <dd className="font-medium text-slate-900">
                  {request.quantity} &times; {request.equipmentName}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase text-slate-500">Dates ({loanDays} day{loanDays === 1 ? "" : "s"})</dt>
                <dd className="font-medium text-slate-900">{formatRange(request.neededFrom, request.neededUntil)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-xs uppercase text-slate-500">Reason / event</dt>
                <dd className="mt-0.5 text-slate-800">{request.purpose}</dd>
              </div>
              {request.depotNotes && (
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase text-slate-500">Depot notes</dt>
                  <dd className="mt-0.5 whitespace-pre-line text-slate-700">{request.depotNotes}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Decision-support panel: surfaces conflicts & context, never decides automatically */}
          <section className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-slate-900">Availability &amp; context</h2>
              <span className="text-xs text-slate-500">Advisory only &mdash; final decision is yours</span>
            </div>

            {report.equipmentStatus !== "active" && (
              <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900">
                <strong>Item status: {report.equipmentStatus}.</strong>{" "}
                {report.equipmentStatusNote ?? "Check with the Depot before approving."}
              </div>
            )}

            {report.exceedsStock ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                <strong>Scheduling conflict:</strong> {report.peakCommitted} of {report.totalQuantity} units are already
                committed on at least one day of this range. Approving {request.quantity} more would exceed depot stock.
              </div>
            ) : (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                <strong>No stock conflict:</strong> peak commitment during these dates is {report.peakCommitted} of{" "}
                {report.totalQuantity} units.
              </div>
            )}

            {report.requesterOverdueCount > 0 && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
                <strong>Heads up:</strong> {request.requesterName} currently has {report.requesterOverdueCount} overdue
                loan{report.requesterOverdueCount === 1 ? "" : "s"}.
              </div>
            )}

            <p className="text-xs text-slate-600">
              {request.department} currently has <strong>{report.departmentActiveCount}</strong> other active (approved
              or checked-out) request{report.departmentActiveCount === 1 ? "" : "s"}.
            </p>

            {report.overlappingBookings.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Overlapping approved / checked-out bookings
                </h3>
                <ul className="mt-1 space-y-1 text-xs text-slate-700">
                  {report.overlappingBookings.map((b) => (
                    <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5">
                      <span>
                        <Link href={`/coordinator/requests/${b.id}`} className="font-mono font-semibold text-brand underline">
                          {b.trackingCode}
                        </Link>{" "}
                        &middot; {b.requesterName} ({b.department}) &middot; qty {b.quantity}
                      </span>
                      <span>{formatRange(b.neededFrom, b.neededUntil)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {report.competingPending.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Other pending requests for overlapping dates
                </h3>
                <ul className="mt-1 space-y-1 text-xs text-slate-700">
                  {report.competingPending.map((b) => (
                    <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5">
                      <span>
                        <Link href={`/coordinator/requests/${b.id}`} className="font-mono font-semibold text-brand underline">
                          {b.trackingCode}
                        </Link>{" "}
                        &middot; {b.requesterName} ({b.department}) &middot; qty {b.quantity}
                      </span>
                      <span>{formatRange(b.neededFrom, b.neededUntil)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* Coordinator decision */}
          {request.status === "pending" && (
            <section className="card">
              <h2 className="mb-3 font-semibold text-slate-900">Your decision</h2>
              <DecisionForm requestId={request.id} requiresAcknowledgement={requiresAck} />
            </section>
          )}

          {(request.status === "pending" || request.status === "approved") && (
            <div className="pt-1">
              <CancelRequestForm requestId={request.id} />
            </div>
          )}
        </div>

        {/* Right column: timeline */}
        <aside className="card h-fit space-y-3">
          <h2 className="font-semibold text-slate-900">Activity log</h2>
          <RequestTimeline events={events} showActors />
          <p className="border-t border-slate-100 pt-2 text-xs text-slate-400">
            Last updated {formatDateTime(request.updatedAt)}
          </p>
        </aside>
      </div>
    </div>
  );
}
