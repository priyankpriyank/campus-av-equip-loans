import type { Metadata } from "next";
import Link from "next/link";
import SignOutButton from "@/components/SignOutButton";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Access denied" };
export const dynamic = "force-dynamic";

export default async function UnauthorizedPage() {
  const session = await getSession();
  const home = session?.user?.role === "coordinator" ? "/coordinator" : "/depot";

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div className="card border-red-200 bg-red-50">
        <h1 className="text-xl font-bold text-red-900">Access denied</h1>
        <p className="mt-2 text-sm text-red-900">
          {session?.user ? (
            <>
              You are signed in as <strong>{session.user.name}</strong> ({session.user.role}), which does not have
              permission to view that page.
            </>
          ) : (
            "You do not have permission to view that page."
          )}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {session?.user ? (
          <>
            <Link href={home} className="btn-primary">
              Go to your dashboard
            </Link>
            <SignOutButton />
          </>
        ) : (
          <Link href="/login" className="btn-primary">
            Sign in
          </Link>
        )}
        <Link href="/" className="btn-secondary">
          Home
        </Link>
      </div>
    </div>
  );
}
