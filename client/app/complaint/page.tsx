"use client";
// Thin voice client over the LangGraph agent (Firebase function `api` → POST /agent).
// The agent decides what to ask next; this page speaks the reply and renders
// the right input for `expect`: text · category · location · photo · yesno · done.
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ChannelList from "@/components/ChannelList";
import ConsentModal from "@/components/ConsentModal";
import { Avatar } from "@/components/Logo";
import Stepper, { type FlowStep } from "@/components/Stepper";
import { CATEGORY_ART, CameraArt, CelebrateArt, MapPinArt, ThumbsArt } from "@/components/Illustrations";
import type { LatLng } from "@/components/MapPicker";
import VoiceInput from "@/components/VoiceInput";
import { CATEGORY_EMOJI, CATEGORY_HI, hi } from "@/lib/i18n/hi";
import { authFetch } from "@/lib/session";
import { speak, stopSpeaking, useSpeechRecognition } from "@/lib/speech";
import { CATEGORIES, type Area, type Category, type Complaint } from "@/lib/types";

const MapPicker = dynamic(() => import("@/components/MapPicker"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-2xl bg-[var(--surface-2)]" />,
});

type Expect = "text" | "category" | "location" | "photo" | "yesno" | "done";
type AgentInput =
  | { type: "start" }
  | { type: "text"; text: string }
  | { type: "category"; category: Category }
  | { type: "location"; lat: number; lng: number }
  | { type: "photo"; photo: string | null };

interface AgentTurn {
  threadId: string;
  reply: string;
  expect: Expect;
  mode: "llm" | "basic";
  trace: string[];
  summary: {
    category: Category | null;
    department: string | null;
    area: Area | null;
    duplicate: { id: string; reportCount: number; distance: number } | null;
    landmark: string | null;
    duration: string | null;
  };
  complaint: Complaint | null;
  merged: boolean;
  anonymous: boolean;
}

type Msg = { from: "bot" | "user"; text: string };

const RANCHI_CENTER: [number, number] = [23.3441, 85.3096];
const CATEGORY_SENTENCE: Record<Category, string> = {
  streetlight: "स्ट्रीट लाइट खराब है",
  garbage: "यहाँ कूड़ा पड़ा है",
  road_damage: "सड़क पर गड्ढा है",
};

async function resizePhoto(file: File, max = 640): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.6);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ComplaintPage() {
  const [consent, setConsent] = useState<boolean | null>(null);
  const [turn, setTurn] = useState<AgentTurn | null>(null);
  const [log, setLog] = useState<Msg[]>([]);
  const [steps, setSteps] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [offline, setOffline] = useState(false);
  const [loc, setLoc] = useState<LatLng | null>(null);
  const [areaPreview, setAreaPreview] = useState<Area | null>(null);
  const [existing, setExisting] = useState<{ lat: number; lng: number; label: string }[]>([]);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const threadId = useRef<string | undefined>(undefined);
  const anonymousRef = useRef(true);
  const voiceOn = useRef(false);
  const logEnd = useRef<HTMLDivElement>(null);

  const speech = useSpeechRecognition((text) => sendText(text));
  const expect: Expect = turn?.expect ?? "text";

  useEffect(() => {
    logEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [log, busy]);
  useEffect(() => () => stopSpeaking(), []);

  async function send(input: AgentInput, userText?: string) {
    if (userText) setLog((l) => [...l, { from: "user", text: userText }]);
    setBusy(true);
    try {
      const res = await authFetch("/api/agent", {
        method: "POST",
        body: JSON.stringify({ threadId: threadId.current, input, anonymous: anonymousRef.current }),
      });
      if (res.status === 503) {
        setOffline(true);
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const t = (await res.json()) as AgentTurn;
      setOffline(false);
      threadId.current = t.threadId;
      setTurn(t);
      setSteps((s) => [...s, ...t.trace]);
      setLog((l) => [...l, { from: "bot", text: t.reply }]);
      if (t.expect === "location") prepareMap();
      await speak(t.reply);
      if (voiceOn.current && speech.supported && (t.expect === "text" || t.expect === "yesno")) speech.start();
    } catch {
      setLog((l) => [...l, { from: "bot", text: "माफ़ कीजिए, कुछ गड़बड़ हुई। कृपया दोबारा कोशिश कीजिए।" }]);
    } finally {
      setBusy(false);
    }
  }

  function sendText(text: string) {
    void send({ type: "text", text }, text);
  }

  async function agree(anonymous: boolean) {
    anonymousRef.current = anonymous;
    setConsent(true);
    const params = new URLSearchParams(window.location.search);
    voiceOn.current = params.get("auto") === "1" && speech.supported;
    const preset = params.get("category") as Category | null;
    await send({ type: "start" });
    if (preset && CATEGORIES.includes(preset)) sendText(CATEGORY_SENTENCE[preset]);
  }

  function onMic() {
    if (speech.listening) return speech.stop();
    voiceOn.current = true;
    speech.start();
  }

  function prepareMap() {
    setLoc((l) => l ?? { lat: RANCHI_CENTER[0], lng: RANCHI_CENTER[1] });
    fetch("/api/complaints")
      .then((r) => r.json())
      .then((d: { complaints: Complaint[] }) =>
        setExisting(
          d.complaints
            .filter((c) => c.status !== "resolved")
            .map((c) => ({ lat: c.lat, lng: c.lng, label: `${CATEGORY_EMOJI[c.category]} ${c.id} · ${c.reportCount} रिपोर्ट` })),
        ),
      )
      .catch(() => {});
  }

  useEffect(() => {
    if (!loc || expect !== "location") return;
    const ctrl = new AbortController();
    fetch(`/api/area?lat=${loc.lat}&lng=${loc.lng}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((a: Area) => setAreaPreview(a))
      .catch(() => {});
    return () => ctrl.abort();
  }, [loc, expect]);

  function locateMe() {
    if (!("geolocation" in navigator)) return setGeoMsg("इस डिवाइस पर लोकेशन उपलब्ध नहीं है — नक्शे पर टैप करें।");
    setGeoMsg("जगह ढूँढ रहे हैं…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLoc({ lat: p.coords.latitude, lng: p.coords.longitude });
        setGeoMsg(null);
      },
      () => setGeoMsg("लोकेशन की अनुमति नहीं मिली — नक्शे पर टैप करके जगह चुनें।"),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    try {
      void send({ type: "photo", photo: await resizePhoto(file) }, "📷 फ़ोटो जोड़ी गई");
    } catch {
      void send({ type: "photo", photo: null }, "फ़ोटो नहीं खुली — छोड़ें");
    }
  }

  function newComplaint() {
    threadId.current = undefined;
    setLog([]);
    setSteps([]);
    setTurn(null);
    setLoc(null);
    void send({ type: "start" });
  }

  if (consent === false) {
    return (
      <div className="card space-y-3 text-center">
        <p>सहमति के बिना शिकायत दर्ज नहीं की जा सकती। आप कभी भी वापस आ सकते हैं।</p>
        <button className="btn-primary" onClick={() => setConsent(null)}>फिर से देखें</button>
      </div>
    );
  }

  const s = turn?.summary;
  const done = expect === "done" && turn?.complaint;
  const CategoryArt = s?.category ? CATEGORY_ART[s.category] : null;
  const flowStep: FlowStep = expect === "location" ? 1 : expect === "photo" ? 2 : expect === "yesno" ? 3 : expect === "done" ? 4 : 0;

  return (
    <div className="space-y-5">
      {consent === null && <ConsentModal onAgree={agree} onDecline={() => setConsent(false)} />}

      <section className="card card-lift space-y-4">
        <Stepper current={flowStep} />
      </section>

      <div className="flex items-center gap-3">
        {CategoryArt ? <CategoryArt className="h-16 w-16 shrink-0 rounded-2xl shadow-sm" /> : <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--brand-soft)] text-3xl" aria-hidden>🎙️</span>}
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">शिकायत दर्ज करें</h1>
          {s?.category && (
            <p className="text-sm text-[var(--muted)]">
              {CATEGORY_HI[s.category]}
              {s.department ? ` · ${s.department}` : ""}
              {s.area ? ` · 📍 ${s.area.wardName}` : ""}
            </p>
          )}
        </div>
      </div>

      {offline && (
        <p className="rounded-xl bg-amber-100 p-3 text-amber-900">
          ⏳ Firebase बैकएंड शुरू हो रहा है… कुछ सेकंड में दोबारा कोशिश कीजिए।
          <button className="ml-2 underline" onClick={() => void send({ type: "start" })}>फिर से</button>
        </p>
      )}

      <section className="card min-h-40 space-y-3" aria-live="polite">
        {log.length === 0 && (
          <div className="flex items-start gap-2"><Avatar /><p className="bubble-bot max-w-[85%]">{hi.greet}</p></div>
        )}
        {log.map((m, i) =>
          m.from === "bot" ? (
            <div key={i} className="flex items-start gap-2"><Avatar /><p className="bubble-bot max-w-[85%]">{m.text}</p></div>
          ) : (
            <p key={i} className="bubble-user">{m.text}</p>
          ),
        )}
        {busy && (
          <div className="flex items-center gap-2"><Avatar /><p className="bubble-bot animate-pulse tracking-[0.3em]">•••</p></div>
        )}
        <div ref={logEnd} />
      </section>

      {expect === "category" && (
        <div className="grid grid-cols-3 gap-3">
          {CATEGORIES.map((c) => {
            const Art = CATEGORY_ART[c];
            return (
              <button key={c} className="pic-btn" disabled={busy} onClick={() => void send({ type: "category", category: c }, `${CATEGORY_EMOJI[c]} ${CATEGORY_HI[c]}`)}>
                <Art className="h-auto w-full" />
                <span className="text-sm">{CATEGORY_HI[c]}</span>
              </button>
            );
          })}
        </div>
      )}

      {expect === "location" && (
        <section className="card space-y-3">
          <div className="flex items-center gap-3">
            <MapPinArt className="h-12 w-12 shrink-0" />
            <p className="font-semibold">नक्शे पर समस्या की जगह टैप कीजिए</p>
          </div>
          <MapPicker center={RANCHI_CENTER} value={loc} onChange={setLoc} existing={existing} />
          <p className="text-sm text-[var(--muted)]">🟠 आपकी जगह · 🔵 पहले से दर्ज शिकायतें (100 मीटर के अंदर एक जैसी शिकायत जुड़ जाएगी)</p>
          {geoMsg && <p className="text-sm">{geoMsg}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn-secondary" onClick={locateMe}>📍 मेरी जगह</button>
            <button
              className="btn-primary flex-1"
              disabled={!loc || busy}
              onClick={() => loc && void send({ type: "location", lat: loc.lat, lng: loc.lng }, `📍 ${areaPreview?.wardName ?? "चुनी गई जगह"}`)}
            >
              आगे बढ़ें {areaPreview ? `— ${areaPreview.wardName}` : ""}
            </button>
          </div>
        </section>
      )}

      {expect === "photo" && (
        <div className="grid grid-cols-2 gap-3">
          <label className="pic-btn cursor-pointer">
            <CameraArt className="h-24 w-24" />
            फ़ोटो जोड़ें
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} disabled={busy} />
          </label>
          <button className="pic-btn" disabled={busy} onClick={() => void send({ type: "photo", photo: null }, "छोड़ें")}>
            <span className="grid h-24 w-24 place-items-center text-5xl" aria-hidden>⏭️</span>
            छोड़ें
          </button>
        </div>
      )}

      {expect === "yesno" && s?.category && (
        <section className="card space-y-3">
          <h2 className="font-bold">पुष्टि करें</h2>
          <p>{CATEGORY_EMOJI[s.category]} <b>{CATEGORY_HI[s.category]}</b> · {s.department}</p>
          {s.area && <p>📍 {s.area.wardName} ({s.area.ward}) · {s.area.zoneName}</p>}
          {s.landmark && <p>🏷️ {s.landmark}</p>}
          {s.duration && <p>⏱️ {s.duration}</p>}
          {s.duplicate && <p className="rounded-xl bg-[var(--brand-soft)] p-2">👥 यहाँ पहले से दर्ज: {s.duplicate.id} ({s.duplicate.distance} मी. दूर)</p>}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button className="pic-btn" disabled={busy} onClick={() => sendText("हाँ")}>
              <ThumbsArt yes className="h-16 w-16" />हाँ, दर्ज करें
            </button>
            <button className="pic-btn" disabled={busy} onClick={() => sendText("नहीं")}>
              <ThumbsArt yes={false} className="h-16 w-16" />नहीं, बदलें
            </button>
          </div>
        </section>
      )}

      {(expect === "text" || expect === "yesno") && (
        <VoiceInput
          supported={speech.supported}
          listening={speech.listening}
          interim={speech.interim}
          error={speech.error}
          onMic={onMic}
          onText={sendText}
          disabled={busy || consent !== true}
          placeholder={log.length <= 1 ? "जैसे: मेरे घर के बाहर की लाइट 3 दिन से खराब है" : undefined}
        />
      )}

      {done && turn?.complaint && (
        <div className="space-y-4">
          <section className="card space-y-2 overflow-hidden p-0 text-center">
            <CelebrateArt className="block h-auto w-full" />
            <div className="space-y-2 p-5">
              <p className="text-sm text-[var(--muted)]">{turn.merged ? "पहले से दर्ज समस्या में जोड़ा गया" : "शिकायत दर्ज हो गई"}</p>
              <p className="text-4xl font-bold tracking-wider text-[var(--brand)]">{turn.complaint.id}</p>
              {turn.merged && (
                <p className="font-semibold">👥 {turn.complaint.reportCount} नागरिकों ने यह समस्या बताई · प्राथमिकता {turn.complaint.priority}/5</p>
              )}
              {turn.anonymous ? (
                <p className="mx-auto max-w-sm rounded-xl bg-[var(--surface-2)] p-2 text-sm">🕶️ गुमनाम शिकायत — यह नंबर लिख लीजिए, इसी से स्थिति पता चलेगी।</p>
              ) : (
                <p className="mx-auto max-w-sm rounded-xl bg-[var(--leaf-soft)] p-2 text-sm">📱 आपके नंबर से जुड़ी — <Link href="/my" className="font-bold underline">मेरी शिकायतें</Link> में ट्रैक करें।</p>
              )}
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link href={`/status?id=${turn.complaint.id}`} className="btn-primary">📋 स्थिति देखें</Link>
                <button className="btn-secondary" onClick={newComplaint}>➕ नई शिकायत</button>
              </div>
            </div>
          </section>
          <ChannelList channels={turn.complaint.channels} title="RMC तक भेजें (हैंड-ऑफ़)" />
        </div>
      )}

      {steps.length > 0 && (
        <details className="card text-sm">
          <summary className="cursor-pointer font-semibold">
            🧠 एजेंट के कदम (LangGraph) · {turn?.mode === "llm" ? "✨ AI" : "⚙️ बेसिक"} · 🔥 Firebase
          </summary>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 font-mono text-xs text-[var(--muted)]">
            {steps.map((st, i) => <li key={i}>{st}</li>)}
          </ol>
        </details>
      )}
    </div>
  );
}
