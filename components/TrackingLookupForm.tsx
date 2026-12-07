"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface TrackingLookupFormProps {
  /** Optional starting value, e.g. when re-trying after a "not found". */
  defaultCode?: string;
}

const CODE_PATTERN = /^EQ-[A-HJ-NP-Z2-9]{6}$/;

/** Normalises "eq7k3f9x", "EQ 7K3F9X", "7k3f9x" etc. to "EQ-7K3F9X". */
function normalise(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = raw.startsWith("EQ") && raw.length === 8 ? raw.slice(2) : raw;
  return `EQ-${body}`;
}

export default function TrackingLookupForm({ defaultCode = "" }: TrackingLookupFormProps) {
  const router = useRouter();
  const [code, setCode] = useState(defaultCode);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return setError("Enter the tracking code you received when you submitted your request.");
    const normalised = normalise(code);
    if (!CODE_PATTERN.test(normalised))
      return setError("Tracking codes look like EQ-7K3F9X: \"EQ-\" followed by 6 letters/numbers.");
    setError(null);
    router.push(`/status/${normalised}`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-2">
      <label htmlFor="code" className="label">Tracking code</label>
      <div className="flex gap-2">
        <input
          id="code"
          className={`input font-mono uppercase tracking-widest ${error ? "input-error" : ""}`}
          placeholder="EQ-7K3F9X"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoComplete="off"
        />
        <button type="submit" className="btn-primary shrink-0">Look up</button>
      </div>
      {error && <p className="field-error">{error}</p>}
    </form>
  );
}
