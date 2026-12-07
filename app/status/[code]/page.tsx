import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LifecycleStepper from "@/components/LifecycleStepper";
import RequestTimeline from "@/components/RequestTimeline";
import StatusBadge from "@/components/StatusBadge";
import { formatDate, formatDateTime, formatRange, todayLocal } from "@/lib/dates";
import {
  getEvents,
  getRecentTrackingCodes,
  getRequestByCode,
  isOverdue,
  TRACKING_CODE_PATTERN,
  toPublicRequest,
  wasReturnedLate,
} from "@/lib/requests";
import type { PublicLoanRequest } from "@/lib/types";

/**
 * Public status lookup: /status/EQ-XXXXXX
 *
 * - generateStaticParams pre-renders the most recent requests at build time.
 * - dynamicParams = true lets older / brand-new codes render on first visit
 *   (then they are cached like the pre-built ones).
 * - Server actions call revalidatePath(`/status/${code}`) whenever a request
 *   changes, and revalidate = 60 is a safety net (e.g. a loan becoming
 *   overdue at midnight without anyone touching it).
 */
export const revalidate = 60;

const PRERENDER_COUNT = 25;

export async function generateStaticParams() {
  try {
    const codes = await getRecentTrackingCodes(PRERENDER_COUNT);
    return codes.map((code) => ({ code }));
  } catch {
    // Database not set up yet (e.g. building before `npm run setup`): render on demand instead.
    return [];
  }
}

async function loadRequest(rawCode: string) {
  const code = decodeURIComponent(rawCode).trim().toUpperCase();
  if (!TRACKING_CODE_PATTERN.test(code)) return null;
  const request = await getRequestByCode(code);
  if (!request) return null;
  const events = await getEvents(request.id);
  return { request: toPublicRequest(request), events };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  return { title: `Request ${decodeURIComponent(code).toUpperCase()}` };
}

function NextStep({ request, overdue, late }: { request: PublicLoanRequest; overdue: boolean; late: boolean }) {
  const box = "rounded-lg border px-4 py-3 text-sm";
  switch (request.status) {
    case "pending":
      return (
        <div className={`${box} border-amber-200 bg-amber-50 text-amber-900`}>
          Your request is waiting for the Equipment Coordinator to review it. This page updates automatically when a
          decision is made - check back here rather than emailing.
        </div>
      );
    case "approved":
      return (
        <div className={`${box} border-sky-200 bg-sky-50 text-sky-900`}>
          <strong>Approved!</strong> Pick up your equipment from the Equipment Depot on or after{" "}
          <strong>{formatDate(request.neededFrom)}</strong>. Bring your tracking code ({request.trackingCode}).
          {request.decisionReason && <span className="mt-1 block">Coordinator&apos;s note: “{request.decisionReason}”</span>}
        </div>
      );
    case "checked_out":
      return overdue ? (
        <div className={`${box} border-red-300 bg-red-50 text-red-900`}>
          <strong>Overdue.</strong> This equipment was due back on {formatDate(request.neededUntil)}. Please return it to
          the Equipment Depot as soon as possible - other people may be waiting for it.
        </div>
      ) : (
        <div className={`${box} border-indigo-200 bg-indigo-50 text-indigo-900`}>
          You have this equipment. Please return it to the Equipment Depot by{" "}
          <strong>{formatDate(request.neededUntil)}</strong>.
        </div>
      );
    case "returned":
      return (
        <div className={`${box} border-emerald-200 bg-emerald-50 text-emerald-900`}>
          Returned{request.returnedAt ? ` on ${formatDateTime(request.returnedAt)}` : ""}. This loan is complete -
          thank you!{late && " (It came back after the agreed return date.)"}
        </div>
      );
    case "denied":
      return (
        <div className={`${box} border-red-200 bg-red-50 text-red-900`}>
          <strong>This request was denied.</strong>
          {request.decisionReason && <span className="block">Reason: “{request.decisionReason}”</span>}
          <span className="mt-1 block">
            You&apos;re welcome to{" "}
            <Link className="font-semibold underline" href="/request">
              submit a new request
            </Link>{" "}
            for different dates or a different item.
          </span>
        </div>
      );
    case "cancelled":
      return (
        <div className={`${box} border-slate-200 bg-slate-50 text-slate-800`}>
          This request was cancelled.{request.decisionReason && ` Reason: “${request.decisionReason}”`}
        </div>
      );
  }
}

export default async function RequestStatusPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const data = await loadRequest(code);
  if (!data) notFound();

  const { request, events } = data;
  const overdue = isOverdue(request, todayLocal());
  const late = wasReturnedLate(request);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tracking code</p>
          <h1 className="font-mono text-3xl font-bold tracking-widest text-slate-900">{request.trackingCode}</h1>
        </div>
        <StatusBadge status={request.status} overdue={overdue} returnedLate={late} size="lg" />
      </div>

      <div className="card space-y-5">
        <LifecycleStepper status={request.status} />
        <NextStep request={request} overdue={overdue} late={late} />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold text-slate-900">Request details</h2>
          <dl className="space-y-2 text-sm">
            {[
              ["Requested by", `${request.requesterDisplayName} (${request.department})`],
              ["Equipment", `${request.quantity} × ${request.equipmentName}`],
              ["Dates", formatRange(request.neededFrom, request.neededUntil)],
              ["Purpose", request.purpose],
              ["Submitted", formatDateTime(request.createdAt)],
            ].map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-2">
                <dt className="text-slate-500">{k}</dt>
                <dd className="col-span-2 font-medium text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold text-slate-900">History</h2>
          <RequestTimeline events={events} />
        </section>
      </div>

      <p className="text-center text-xs text-slate-500">
        Last change recorded {formatDateTime(request.updatedAt)} &middot;{" "}
        <Link href="/status" className="underline">
          Look up another code
        </Link>
      </p>
    </div>
  );
}
