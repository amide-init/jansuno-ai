"use client";
// Status by voice + simulated "3 days later" follow-up with resolve / escalate.
import { useEffect, useRef, useState } from "react";
import ChannelList from "@/components/ChannelList";
import { CATEGORY_ART } from "@/components/Illustrations";
import { Avatar } from "@/components/Logo";
import VoiceInput from "@/components/VoiceInput";
import { CATEGORY_EMOJI, CATEGORY_HI, STATUS_HI, hi, isNo, isYes } from "@/lib/i18n/hi";
import { speak, stopSpeaking, useSpeechRecognition } from "@/lib/speech";
import type { Complaint, ComplaintEvent } from "@/lib/types";

type StatusResponse = { complaint: Complaint; events: ComplaintEvent[]; sentence: string };

const EVENT_HI: Record<ComplaintEvent["type"], string> = {
  created: "📝 दर्ज",
  merged: "👥 नई रिपोर्ट जुड़ी",
  followup_asked: "📞 फ़ॉलो-अप पूछा",
  followup_yes: "✅ नागरिक: ठीक हुआ",
  followup_no: "❌ नागरिक: ठीक नहीं हुआ",
  escalated: "⬆️ एस्केलेट",
  resolved: "🎉 हल",
};

const STATUS_COLOR: Record<Complaint["status"], string> = {
  routed: "bg-blue-100 text-blue-900",
  follow_up_pending: "bg-amber-100 text-amber-900",
  escalated: "bg-red-100 text-red-900",
  resolved: "bg-emerald-100 text-emerald-900",
};

export default function StatusPage() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [message, setMessage] = useState<string>(hi.askStatusId);
  const [busy, setBusy] = useState(false);
  const mode = useRef<"lookup" | "followup">("lookup");
  const voiceOn = useRef(false);

  const speech = useSpeechRecognition((text) => onText(text));

  async function tell(text: string, listen = false) {
    setMessage(text);
    await speak(text);
    if (listen && voiceOn.current && speech.supported) speech.start();
  }

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (id) void lookup(id, false);
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function lookup(raw: string, voice = true) {
    setBusy(true);
    try {
      const res = await fetch(`/api/complaints/${encodeURIComponent(raw)}`);
      if (!res.ok) {
        setData(null);
        return void tell(hi.notFound);
      }
      const d = (await res.json()) as StatusResponse;
      setData(d);
      mode.current = d.complaint.status === "follow_up_pending" ? "followup" : "lookup";
      if (voice) void tell(d.sentence, mode.current === "followup");
      else setMessage(d.sentence);
    } finally {
      setBusy(false);
    }
  }

  async function followUp(body: { simulate: true } | { fixed: boolean }) {
    if (!data) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/complaints/${data.complaint.id}/followup`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) return void tell("माफ़ कीजिए, अपडेट नहीं हो पाया।");
      const d = (await res.json()) as StatusResponse;
      setData(d);
      if ("simulate" in body) {
        mode.current = "followup";
        void tell(hi.askFixed(CATEGORY_HI[d.complaint.category]), true);
      } else {
        mode.current = "lookup";
        void tell(body.fixed ? hi.thanksResolved : hi.escalated(d.complaint.escalation[0]?.label ?? "ज़ोनल अधिकारी"));
      }
    } finally {
      setBusy(false);
    }
  }

  function onText(text: string) {
    if (mode.current === "followup" && data) {
      if (isYes(text)) return void followUp({ fixed: true });
      if (isNo(text)) return void followUp({ fixed: false });
      return void tell(hi.didNotCatch, true);
    }
    void lookup(text);
  }

  function onMic() {
    if (speech.listening) return speech.stop();
    voiceOn.current = true;
    speech.start();
  }

  const c = data?.complaint;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--sky-soft)] text-3xl" aria-hidden>📋</span>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">शिकायत की स्थिति</h1>
          <p className="text-sm text-[var(--muted)]">नंबर बोलिए — जैसे “एक” या “RNC 2026 0001”</p>
        </div>
      </div>

      <div className="flex items-start gap-2" aria-live="polite"><Avatar /><p className="bubble-bot max-w-[85%]">{message}</p></div>

      <VoiceInput
        supported={speech.supported}
        listening={speech.listening}
        interim={speech.interim}
        error={speech.error}
        onMic={onMic}
        onText={onText}
        disabled={busy}
        placeholder={mode.current === "followup" ? "हाँ / नहीं" : "शिकायत नंबर, जैसे RNC-2026-0001 या 1"}
      />

      {c && (
        <section className="card card-lift space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            {(() => { const Art = CATEGORY_ART[c.category]; return <Art className="h-14 w-14 rounded-xl" />; })()}
            <p className="font-display text-2xl font-extrabold tracking-wider text-[var(--brand)]">{c.id}</p>
            <span className={`badge ${STATUS_COLOR[c.status]}`}>{STATUS_HI[c.status]}</span>
            <span className="badge bg-[var(--surface-2)]">प्राथमिकता {c.priority}/5</span>
          </div>
          <p>{CATEGORY_EMOJI[c.category]} <b>{CATEGORY_HI[c.category]}</b> · {c.department}</p>
          <p>📍 {c.wardName} ({c.ward}) · {c.zoneName}{c.landmark ? ` · 🏷️ ${c.landmark}` : ""}</p>
          <p className="text-[var(--muted)]">“{c.description}”</p>
          <p>👥 {c.reportCount} नागरिकों ने रिपोर्ट किया</p>
          {c.photo && <img src={c.photo} alt="शिकायत की फ़ोटो" className="h-40 rounded-xl object-cover" />}

          <ol className="space-y-2 border-l-2 border-dashed border-[var(--ochre)] pl-5 text-sm">
            {data!.events.map((e, i) => (
              <li key={i} className="relative break-words before:absolute before:-left-[27px] before:top-1.5 before:h-3 before:w-3 before:rounded-full before:bg-[var(--brand)] before:ring-4 before:ring-[var(--brand-soft)]">
                <b>{EVENT_HI[e.type]}</b>
                {e.note ? ` — ${e.note}` : ""}
                <span className="ml-2 text-[var(--muted)]">{new Date(e.createdAt).toLocaleString("hi-IN")}</span>
              </li>
            ))}
          </ol>

          {c.status === "routed" && (
            <button className="btn-secondary w-full" onClick={() => followUp({ simulate: true })} disabled={busy}>
              ⏩ +3 दिन बाद (फ़ॉलो-अप सिमुलेट करें)
            </button>
          )}
          {c.status === "follow_up_pending" && (
            <div className="space-y-2">
              <p className="font-semibold">{hi.askFixed(CATEGORY_HI[c.category])}</p>
              <div className="flex gap-3">
                <button className="btn-primary flex-1" onClick={() => followUp({ fixed: true })} disabled={busy}>✅ हाँ, ठीक हुआ</button>
                <button className="btn-secondary flex-1" onClick={() => followUp({ fixed: false })} disabled={busy}>❌ नहीं</button>
              </div>
            </div>
          )}
        </section>
      )}

      {c?.status === "escalated" && <ChannelList channels={c.escalation} title="⬆️ एस्केलेशन — रिमाइंडर भेजें" />}
      {c && c.status !== "escalated" && c.status !== "resolved" && <ChannelList channels={c.channels} title="RMC तक भेजें (हैंड-ऑफ़)" />}
    </div>
  );
}
