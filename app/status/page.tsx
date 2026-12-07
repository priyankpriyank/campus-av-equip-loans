import type { Metadata } from "next";
import TrackingLookupForm from "@/components/TrackingLookupForm";

export const metadata: Metadata = { title: "Check request status" };

export default function StatusLookupPage() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <h1 className="page-title">Check your request status</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter the tracking code you were given when you submitted your request. You&apos;ll see whether it&apos;s been
          approved, picked up or returned - no need to contact the Coordinator.
        </p>
      </div>
      <div className="card">
        <TrackingLookupForm />
      </div>
    </div>
  );
}
