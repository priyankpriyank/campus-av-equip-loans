import SignOutButton from "@/components/SignOutButton";
import { requireRole } from "@/lib/auth";

export default async function DepotLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("depot", "/depot");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <span className="rounded bg-indigo-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-indigo-800">
            Equipment Depot
          </span>
          <span className="text-sm text-slate-600">Pickups &amp; returns desk</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span>
            Signed in as <strong className="text-slate-900">{user.name}</strong>
          </span>
          <SignOutButton />
        </div>
      </div>
      {children}
    </div>
  );
}
