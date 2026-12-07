import type { Metadata } from "next";
import Link from "next/link";
import NavBar from "@/components/NavBar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Campus AV & Equipment Loans",
    template: "%s | Campus AV & Equipment Loans",
  },
  description:
    "Borrow audio-visual gear, laptop carts and other campus equipment from the Equipment Depot.",
};

// NOTE: the root layout deliberately does NOT read the session/cookies.
// Reading cookies here would make every page dynamic and break the statically
// generated equipment catalogue and status pages. Staff-only layouts show
// the signed-in user instead.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <header className="bg-brand text-white shadow">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="text-lg font-bold tracking-tight">
              Campus AV &amp; Equipment Loans
            </Link>
            <NavBar />
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
          Equipment Depot &middot; Facilities Office &middot; Mohawk College (course project)
        </footer>
      </body>
    </html>
  );
}
