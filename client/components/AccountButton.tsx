"use client";
import Link from "next/link";
import { useSession } from "@/lib/session";

/** Header pill: "लॉगिन" for guests, "मेरी शिकायतें" for logged-in citizens. */
export default function AccountButton() {
  const { session, ready } = useSession();
  if (!ready) return <span className="nav-pill opacity-0" aria-hidden>👤</span>;
  return session ? (
    <Link href="/my" className="nav-pill bg-[var(--brand-soft)]" title={`+91 ${session.phone}`}>
      <span aria-hidden>👤</span><span className="hidden sm:inline">मेरी शिकायतें</span><span className="sr-only sm:hidden">मेरी शिकायतें</span>
    </Link>
  ) : (
    <Link href="/login" className="nav-pill border-2 border-[var(--brand)] text-[var(--brand)]">
      <span aria-hidden>📱</span><span>लॉगिन</span>
    </Link>
  );
}
