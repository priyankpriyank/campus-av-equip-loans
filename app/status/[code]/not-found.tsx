import Link from "next/link";
import TrackingLookupForm from "@/components/TrackingLookupForm";

/** Shown when a tracking code doesn't match any request. */
export default function RequestNotFound() {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="card border-amber-300 bg-amber-50">
        <h1 className="text-xl font-bold text-amber-900">No request found</h1>
        <p className="mt-2 text-sm text-amber-900">
          We couldn&apos;t find a request with that tracking code. Check for typos - codes look like{" "}
          <span className="font-mono font-semibold">EQ-7K3F9X</span> and never contain the letters O or I or the digits 0
          or 1.
        </p>
      </div>
      <div className="card">
        <TrackingLookupForm />
      </div>
      <p className="text-center text-sm text-slate-600">
        Lost your code? Contact the Equipment Coordinator, or{" "}
        <Link href="/request" className="font-semibold text-brand underline">
          submit a new request
        </Link>
        .
      </p>
    </div>
  );
}
