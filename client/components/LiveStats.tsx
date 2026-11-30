"use client";
// Small live counter on the home page — shows the system is real and in use.
import { useEffect, useState } from "react";

interface Totals { complaints: number; reports: number; resolved: number; escalated: number }

export default function LiveStats() {
  const [t, setT] = useState<Totals | null>(null);

  useEffect(() => {
    fetch("/api/complaints")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { wards: { total: number; reports: number; resolved: number; escalated: number }[] } | null) => {
        if (!d) return;
        setT(
          d.wards.reduce(
            (a, w) => ({ complaints: a.complaints + w.total, reports: a.reports + w.reports, resolved: a.resolved + w.resolved, escalated: a.escalated + w.escalated }),
            { complaints: 0, reports: 0, resolved: 0, escalated: 0 },
          ),
        );
      })
      .catch(() => {});
  }, []);

  const items = [
    { n: t?.reports ?? 0, label: "आवाज़ें सुनी गईं", color: "text-[var(--brand)]", bg: "bg-[var(--brand-soft)]" },
    { n: t?.complaints ?? 0, label: "समस्याएँ दर्ज", color: "text-[var(--indigo)]", bg: "bg-[var(--sky-soft)]" },
    { n: t?.resolved ?? 0, label: "हल हुईं", color: "text-[var(--leaf)]", bg: "bg-[var(--leaf-soft)]" },
  ];

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((i) => (
        <div key={i.label} className={`rounded-2xl ${i.bg} px-2 py-3 text-center`}>
          <p className={`font-display text-3xl font-extrabold leading-none ${i.color}`}>{t ? i.n : "—"}</p>
          <p className="mt-1 text-xs font-semibold text-[var(--muted)] sm:text-sm">{i.label}</p>
        </div>
      ))}
    </div>
  );
}
