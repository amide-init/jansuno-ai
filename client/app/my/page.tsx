"use client";
// "मेरी शिकायतें" — a logged-in citizen's complaints, with follow-up actions.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CATEGORY_ART } from "@/components/Illustrations";
import { CATEGORY_HI, STATUS_HI } from "@/lib/i18n/hi";
import { authFetch, setSession, useSession } from "@/lib/session";
import type { Complaint } from "@/lib/types";

type Mine = Complaint & { sentence: string };

const STATUS_COLOR: Record<Complaint["status"], string> = {
  routed: "bg-[var(--sky-soft)] text-[var(--indigo)]",
  follow_up_pending: "bg-[var(--ochre-soft)] text-amber-900",
  escalated: "bg-red-50 text-red-800",
  resolved: "bg-[var(--leaf-soft)] text-[var(--leaf)]",
};

export default function MyComplaints() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [items, setItems] = useState<Mine[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await authFetch("/api/me/complaints");
    if (res.status === 401) return router.replace("/login?next=/my");
    if (res.ok) setItems(((await res.json()) as { complaints: Mine[] }).complaints);
  }, [router]);

  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace("/login?next=/my");
    else void load();
  }, [ready, session, load, router]);

  async function answer(id: string, fixed: boolean) {
    setBusyId(id);
    try {
      await authFetch(`/api/complaints/${id}/followup`, { method: "POST", body: JSON.stringify({ fixed }) });
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const pending = items?.filter((c) => c.status === "follow_up_pending" || c.status === "routed") ?? [];
  const waiting = items?.filter((c) => c.status === "follow_up_pending").length ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--brand-soft)] text-3xl" aria-hidden>👤</span>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold sm:text-3xl">मेरी शिकायतें</h1>
          {session && <p className="text-sm text-[var(--muted)]">📱 +91 {session.phone}</p>}
        </div>
        <button className="btn-secondary" onClick={() => { setSession(null); router.replace("/"); }}>लॉगआउट</button>
      </div>

      {waiting > 0 && (
        <p className="rounded-2xl border-2 border-[var(--ochre)] bg-[var(--ochre-soft)] p-3 font-semibold">
          🔔 {waiting} शिकायत{waiting > 1 ? "ों" : ""} पर आपका जवाब चाहिए — क्या समस्या ठीक हुई?
        </p>
      )}

      {items === null ? (
        <div className="card animate-pulse text-[var(--muted)]">लोड हो रहा है…</div>
      ) : items.length === 0 ? (
        <div className="card space-y-3 text-center">
          <p className="text-4xl" aria-hidden>🌱</p>
          <p>अभी तक आपकी कोई शिकायत नहीं। (गुमनाम शिकायतें यहाँ नहीं दिखतीं।)</p>
          <Link href="/complaint?auto=1" className="btn-primary">🎙️ पहली शिकायत बोलिए</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((c) => {
            const Art = CATEGORY_ART[c.category];
            const ask = pending.includes(c);
            return (
              <li key={c.id} className={`card space-y-3 ${c.status === "follow_up_pending" ? "ring-2 ring-[var(--ochre)]" : ""}`}>
                <div className="flex items-start gap-3">
                  <Art className="h-14 w-14 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/status?id=${c.id}`} className="font-display text-xl font-extrabold text-[var(--brand)] hover:underline">{c.id}</Link>
                      <span className={`badge ${STATUS_COLOR[c.status]}`}>{STATUS_HI[c.status]}</span>
                    </div>
                    <p className="text-sm">{CATEGORY_HI[c.category]} · 📍 {c.wardName} · 👥 {c.reportCount}</p>
                    <p className="mt-1 text-sm text-[var(--muted)]">{c.sentence}</p>
                  </div>
                </div>
                {ask && (
                  <div className="space-y-2 rounded-xl bg-[var(--surface-2)] p-3">
                    <p className="font-semibold">क्या यह समस्या ठीक हो गई?</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button className="btn-primary" disabled={busyId === c.id} onClick={() => answer(c.id, true)}>✅ हाँ, ठीक हुई</button>
                      <button className="btn-secondary" disabled={busyId === c.id} onClick={() => answer(c.id, false)}>❌ नहीं — आगे बढ़ाएँ</button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
