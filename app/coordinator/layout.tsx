import Link from "next/link";

export default function CoordinatorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-brand/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-brand">
            Coordinator
          </span>
          <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
            <Link href="/coordinator" className="rounded px-3 py-1.5 text-slate-700 hover:bg-slate-200/70">
              Requests
            </Link>
            <Link href="/coordinator/equipment" className="rounded px-3 py-1.5 text-slate-700 hover:bg-slate-200/70">
              Equipment
            </Link>
            <Link href="/coordinator/settings" className="rounded px-3 py-1.5 text-slate-700 hover:bg-slate-200/70">
              API &amp; Settings
            </Link>
          </nav>
        </div>
      </div>
      {children}
    </div>
  );
}
