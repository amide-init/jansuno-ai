"use client";
import { useState } from "react";
import type { Channel } from "@/lib/types";

const ICON: Record<Channel["type"], string> = {
  whatsapp: "💬",
  portal: "🌐",
  tollfree: "📞",
  zonal_officer: "👤",
  helpline: "☎️",
};

export default function ChannelList({ channels, title }: { channels: Channel[]; title: string }) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(c: Channel) {
    if (!c.script) return;
    try {
      await navigator.clipboard.writeText(c.script);
      setCopied(c.type);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      /* clipboard blocked — the text is still visible to copy manually */
    }
  }

  return (
    <section className="card space-y-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <ul className="space-y-2">
        {channels.map((c) => (
          <li key={c.type + c.label} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--surface-2)] p-3">
            <span aria-hidden className="text-2xl">{ICON[c.type]}</span>
            <div className="min-w-0 flex-1">
              <p className="font-medium">{c.label}</p>
              <p className="text-sm text-[var(--muted)]">
                {c.target || "संपर्क विवरण सत्यापित होना बाकी"}
                {!c.verified && <span className="ml-2 rounded bg-amber-200/70 px-1.5 text-xs text-amber-900">unverified</span>}
              </p>
            </div>
            {c.href && (
              <a className="btn-secondary" href={c.href} target="_blank" rel="noopener noreferrer">
                खोलें
              </a>
            )}
            {c.script && (
              <button type="button" className="btn-secondary" onClick={() => copy(c)}>
                {copied === c.type ? "✓ कॉपी" : "संदेश कॉपी"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
