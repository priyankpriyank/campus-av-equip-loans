import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-12 text-center">
      <h1 className="page-title">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you were looking for doesn&apos;t exist.</p>
      <Link href="/" className="btn-primary mt-6">
        Back to home
      </Link>
    </div>
  );
}
