"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavLinkItem {
  href: string;
  label: string;
}

const PUBLIC_LINKS: NavLinkItem[] = [
  { href: "/equipment", label: "Equipment" },
  { href: "/request", label: "Request" },
  { href: "/status", label: "Check status" },
];

const STAFF_LINKS: NavLinkItem[] = [
  { href: "/coordinator", label: "Coordinator" },
  { href: "/depot", label: "Depot" },
];

export default function NavBar() {
  const pathname = usePathname();

  function linkClass(href: string): string {
    const isActive = pathname === href || pathname.startsWith(`${href}/`);
    return isActive
      ? "rounded bg-white/20 px-3 py-1.5 font-semibold text-white"
      : "rounded px-3 py-1.5 text-white/90 hover:bg-white/15";
  }

  return (
    <nav className="flex flex-wrap items-center gap-1 text-sm font-medium">
      {PUBLIC_LINKS.map((item) => (
        <Link key={item.href} href={item.href} className={linkClass(item.href)}>
          {item.label}
        </Link>
      ))}
      <span className="mx-1 hidden h-5 w-px bg-white/30 sm:inline-block" />
      {STAFF_LINKS.map((item) => (
        <Link key={item.href} href={item.href} className={linkClass(item.href)}>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
