import type { Metadata, Viewport } from "next";
import { Baloo_2, Hind } from "next/font/google";
import Link from "next/link";
import AccountButton from "@/components/AccountButton";
import AiModeBadge from "@/components/AiModeBadge";
import { LogoMark } from "@/components/Logo";
import "./globals.css";

const baloo = Baloo_2({ subsets: ["devanagari", "latin"], weight: ["500", "600", "700", "800"], variable: "--font-baloo", display: "swap" });
const hind = Hind({ subsets: ["devanagari", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-hind", display: "swap" });

export const metadata: Metadata = {
  title: "JanSuno AI — जनसुनो",
  description: "Hindi voice-first civic grievance agent for Ranchi. Speak your complaint, get a tracked complaint ID.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fff8ee",
  colorScheme: "light",
};

const NAV = [
  { href: "/complaint", icon: "🎙️", label: "शिकायत" },
  { href: "/status", icon: "📋", label: "स्थिति" },
  { href: "/dashboard", icon: "📊", label: "डैशबोर्ड" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi" className={`${baloo.variable} ${hind.variable}`}>
      <body className="min-h-dvh">
        <header className="sticky top-0 z-[900] bg-[var(--surface)]/95 backdrop-blur">
          <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
            <Link href="/" className="flex items-center gap-2.5">
              <LogoMark className="h-11 w-11" />
              <span className="leading-tight">
                <span className="font-display block text-2xl font-extrabold text-[var(--brand)]">जनसुनो</span>
                <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--muted)]">JanSuno AI</span>
              </span>
            </Link>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-1 text-[15px]">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="nav-pill">
                  <span aria-hidden>{n.icon}</span>
                  <span className="hidden sm:inline">{n.label}</span>
                  <span className="sr-only sm:hidden">{n.label}</span>
                </Link>
              ))}
              <AccountButton />
              <AiModeBadge />
            </div>
          </nav>
          <div className="folk-zigzag" aria-hidden />
        </header>

        <main className="mx-auto max-w-3xl overflow-x-clip px-4 py-6">{children}</main>

        <footer className="mt-6">
          <div className="folk-band" aria-hidden />
          <div className="mx-auto max-w-3xl px-4 py-6 text-center text-sm text-[var(--muted)]">
            <p className="font-display text-base font-bold text-[var(--text)]">जनसुनो — हर आवाज़ की सुनवाई</p>
            <p>रांची नगर निगम क्षेत्र (डेमो) · आवाज़ की रिकॉर्डिंग जनसुनो सेव नहीं करता · DPDP Act 2023 के अनुरूप सहमति</p>
            <p className="mt-1 text-xs">Built with voice using Wispr Flow · LangGraph agent on Firebase</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
