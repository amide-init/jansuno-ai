"use client";
// Public ward-level accountability view. No personal data is shown.
import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_EMOJI, CATEGORY_HI, STATUS_HI } from "@/lib/i18n/hi";
import type { Complaint } from "@/lib/types";

interface WardSummary {
  ward: string; wardName: string; zoneName: string;
  total: number; open: number; escalated: number; resolved: number; reports: number;
}

export default function Dashboard() {
  const [wards, setWards] = useState<WardSummary[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/complaints")
        .then((r) => r.json())
        .then((d: { wards: WardSummary[]; complaints: Complaint[] }) => {
          if (!alive) return;
          setWards(d.wards);
          setComplaints(d.complaints);
          setLoaded(true);
        })
        .catch(() => setLoaded(true));
    void load();
    const t = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const totals = wards.reduce(
    (a, w) => ({ open: a.open + w.open, escalated: a.escalated + w.escalated, resolved: a.resolved + w.resolved, reports: a.reports + w.reports }),
    { open: 0, escalated: 0, resolved: 0, reports: 0 },
  );

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">📊 वार्ड डैशबोर्ड</h1>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["खुली", totals.open, "text-blue-700 dark:text-blue-300"],
          ["एस्केलेट", totals.escalated, "text-red-700 dark:text-red-300"],
          ["हल", totals.resolved, "text-emerald-700 dark:text-emerald-300"],
          ["कुल रिपोर्ट", totals.reports, "text-[var(--brand)]"],
        ].map(([label, n, color]) => (
          <div key={label as string} className="card text-center">
            <p className={`text-3xl font-bold ${color}`}>{n as number}</p>
            <p className="text-sm text-[var(--muted)]">{label as string}</p>
          </div>
        ))}
      </div>

      {loaded && wards.length === 0 ? (
        <div className="card text-center">
          अभी कोई शिकायत नहीं। <Link href="/complaint" className="text-[var(--brand)] underline">पहली शिकायत दर्ज करें</Link>
        </div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-[var(--surface-2)]">
              <tr>
                <th className="p-3">वार्ड</th><th className="p-3">ज़ोन</th>
                <th className="p-3 text-right">खुली</th><th className="p-3 text-right">एस्केलेट</th>
                <th className="p-3 text-right">हल</th><th className="p-3 text-right">रिपोर्ट</th>
              </tr>
            </thead>
            <tbody>
              {wards.map((w) => (
                <tr key={w.ward} className="border-t border-[var(--line)]">
                  <td className="p-3 font-medium">{w.wardName} <span className="text-[var(--muted)]">({w.ward})</span></td>
                  <td className="p-3">{w.zoneName}</td>
                  <td className="p-3 text-right">{w.open}</td>
                  <td className="p-3 text-right font-semibold text-red-700 dark:text-red-300">{w.escalated}</td>
                  <td className="p-3 text-right">{w.resolved}</td>
                  <td className="p-3 text-right">{w.reports}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {complaints.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">हाल की शिकायतें</h2>
          {complaints.slice(0, 20).map((c) => (
            <Link key={c.id} href={`/status?id=${c.id}`} className="card flex flex-wrap items-center gap-2 py-3 hover:border-[var(--brand)]">
              <span aria-hidden>{CATEGORY_EMOJI[c.category]}</span>
              <b>{c.id}</b>
              <span className="text-sm">{CATEGORY_HI[c.category]} · {c.wardName}</span>
              <span className="ml-auto text-sm text-[var(--muted)]">👥 {c.reportCount} · {STATUS_HI[c.status]}</span>
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
