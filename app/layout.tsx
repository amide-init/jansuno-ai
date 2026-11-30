import type { Metadata, Viewport } from "next";
import Link from "next/link";
import AiModeBadge from "@/components/AiModeBadge";
import "./globals.css";

export const metadata: Metadata = {
  title: "JanSuno AI — जनसुनो",
  description: "Hindi voice-first civic grievance copilot for Ranchi. Speak your complaint, get a tracked complaint ID.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#c2410c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="hi">
      <body className="min-h-dvh">
        <header className="border-b border-[var(--line)] bg-[var(--surface)]">
          <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-xl font-bold text-[var(--brand)]">
              <span aria-hidden>🎙️</span> जनसुनो <span className="text-sm font-medium text-[var(--muted)]">JanSuno AI</span>
            </Link>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
              <Link href="/complaint" className="hover:underline">शिकायत</Link>
              <Link href="/status" className="hover:underline">स्थिति</Link>
              <Link href="/dashboard" className="hover:underline">डैशबोर्ड</Link>
              <AiModeBadge />
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-3xl overflow-x-clip px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-8 text-center text-xs text-[var(--muted)]">
          रांची (डेमो) · आवाज़ की रिकॉर्डिंग सेव नहीं होती · DPDP Act 2023 के अनुरूप सहमति · Built with voice using Wispr Flow
        </footer>
      </body>
    </html>
  );
}
