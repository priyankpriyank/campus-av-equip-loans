import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Staff sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { callbackUrl } = await searchParams;
  const session = await getSession();

  if (session?.user) {
    redirect(session.user.role === "coordinator" ? "/coordinator" : "/depot");
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="page-title">Staff sign in</h1>
        <p className="mt-1 text-sm text-slate-600">
          Sign in with your Equipment Coordinator or Depot Staff account. Requesters do not need an account &mdash;{" "}
          <Link href="/request" className="font-medium text-brand underline">
            submit a request directly
          </Link>
          .
        </p>
      </div>
      <LoginForm callbackUrl={typeof callbackUrl === "string" ? callbackUrl : undefined} />
    </div>
  );
}
