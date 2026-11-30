"use client";
// Conversational filing flow (ARCHITECTURE.md §2):
// issue → (category) → follow-ups → location → photo → confirm → done
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ChannelList from "@/components/ChannelList";
import ConsentModal from "@/components/ConsentModal";
import VoiceInput from "@/components/VoiceInput";
import type { LatLng } from "@/components/MapPicker";
import { CATEGORY_EMOJI, CATEGORY_HI, hi, isNo, isSkip, isYes } from "@/lib/i18n/hi";
import { speak, stopSpeaking, useSpeechRecognition } from "@/lib/speech";
import { CATEGORIES, type Area, type Category, type Complaint, type Understanding } from "@/lib/types";

const MapPicker = dynamic(() => import("@/components/MapPicker"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-2xl bg-[var(--surface-2)]" />,
});

type Step = "issue" | "category" | "followup" | "location" | "photo" | "confirm" | "submitting" | "done";
type Msg = { from: "bot" | "user"; text: string };
type CreateResponse = { complaint: Complaint; merged: boolean; sentence: string };

const RANCHI_CENTER: [number, number] = [23.3441, 85.3096];
const CATEGORY_HINT: Record<Category, string> = { streetlight: "बत्ती", garbage: "कूड़ा", road_damage: "गड्ढा" };

async function resizePhoto(file: File, max = 900): Promise<string> {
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
    return canvas.toDataURL("image/jpeg", 0.7);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ComplaintPage() {
  const [consent, setConsent] = useState<boolean | null>(null);
  const [step, setStepState] = useState<Step>("issue");
  const stepRef = useRef<Step>("issue");
  const [log, setLog] = useState<Msg[]>([]);
  const [busy, setBusy] = useState(false);

  const [issue, setIssue] = useState("");
  const [u, setU] = useState<Understanding | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [qIndex, setQIndex] = useState(0);
  const [loc, setLoc] = useState<LatLng | null>(null);
  const [area, setArea] = useState<Area | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [result, setResult] = useState<CreateResponse | null>(null);
  const [existing, setExisting] = useState<{ lat: number; lng: number; label: string }[]>([]);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);

  const voiceOn = useRef(false); // auto-listen only after the citizen has used the mic once
  const logEnd = useRef<HTMLDivElement>(null);

  const speech = useSpeechRecognition((text) => handleText(text));

  function setStep(s: Step) {
    stepRef.current = s;
    setStepState(s);
  }

  /** Bot says something (screen + voice), then optionally listens for the answer. */
  async function say(text: string, listen = false) {
    setLog((l) => [...l, { from: "bot", text }]);
    await speak(text);
    if (listen && voiceOn.current && speech.supported) speech.start();
  }

  function userSaid(text: string) {
    setLog((l) => [...l, { from: "user", text }]);
  }

  useEffect(() => {
    logEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [log]);

  useEffect(() => () => stopSpeaking(), []);

  function agree() {
    setConsent(true);
    const auto = new URLSearchParams(window.location.search).get("auto") === "1";
    voiceOn.current = auto && speech.supported;
    void say(hi.greet, true);
  }

  function onMic() {
    if (speech.listening) return speech.stop();
    voiceOn.current = true;
    speech.start();
  }

  async function classify(text: string): Promise<Understanding | null> {
    setBusy(true);
    try {
      const res = await fetch("/api/classify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      return res.ok ? ((await res.json()) as Understanding) : null;
    } catch {
      return null;
    } finally {
      setBusy(false);
    }
  }

  function handleText(text: string) {
    switch (stepRef.current) {
      case "issue": return void onIssue(text);
      case "category": return void onCategoryText(text);
      case "followup": return onFollowUp(text);
      case "photo": userSaid(text); return isSkip(text) ? toConfirm() : void say(hi.askPhoto);
      case "confirm": return onConfirm(text);
      default: return;
    }
  }

  async function onIssue(text: string) {
    userSaid(text);
    setIssue(text);
    const res = await classify(text);
    if (!res?.category) {
      setStep("category");
      return say(hi.askCategory, true);
    }
    afterCategory(res);
  }

  async function onCategoryText(text: string) {
    userSaid(text);
    const res = await classify(`${issue} ${text}`);
    if (!res?.category) return say(hi.askCategory, true);
    afterCategory(res);
  }

  async function pickCategory(c: Category) {
    userSaid(`${CATEGORY_EMOJI[c]} ${CATEGORY_HI[c]}`);
    const res = await classify(`${issue} ${CATEGORY_HINT[c]}`);
    afterCategory(res?.category ? res : { category: c, confidence: 1, department: null, followUps: [], mode: "basic" });
  }

  function afterCategory(res: Understanding) {
    setU(res);
    const intro = hi.understood(CATEGORY_HI[res.category!]);
    const prefill: Record<string, string> = {};
    if (res.duration) prefill.duration = res.duration;
    if (res.landmark) prefill.landmark = res.landmark;
    setAnswers(prefill);
    if (res.followUps.length) {
      setQIndex(0);
      setStep("followup");
      void say(`${intro} ${res.followUps[0].question}`, true);
    } else {
      toLocation(intro);
    }
  }

  function onFollowUp(text: string) {
    if (!u) return;
    userSaid(text);
    const q = u.followUps[qIndex];
    setAnswers((a) => ({ ...a, [q.key]: text }));
    const next = qIndex + 1;
    if (next < u.followUps.length) {
      setQIndex(next);
      void say(u.followUps[next].question, true);
    } else {
      toLocation("धन्यवाद।");
    }
  }

  function toLocation(prefix: string) {
    setStep("location");
    setLoc((l) => l ?? { lat: RANCHI_CENTER[0], lng: RANCHI_CENTER[1] });
    void say(`${prefix} ${hi.askLocation}`);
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
    if (!loc) return;
    const ctrl = new AbortController();
    fetch(`/api/area?lat=${loc.lat}&lng=${loc.lng}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((a: Area) => setArea(a))
      .catch(() => {});
    return () => ctrl.abort();
  }, [loc]);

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

  function confirmLocation() {
    if (!loc) return;
    userSaid(`📍 ${area?.wardName ?? "चुनी गई जगह"}`);
    setStep("photo");
    void say(hi.askPhoto, true);
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await resizePhoto(file));
      userSaid("📷 फ़ोटो जोड़ी गई");
      toConfirm();
    } catch {
      void say("फ़ोटो नहीं खुल पाई। आप इसे छोड़ सकते हैं।");
    }
  }

  function toConfirm() {
    setStep("confirm");
    void say(hi.confirm(CATEGORY_HI[u!.category!], area?.wardName ?? "चुनी गई जगह"), true);
  }

  function onConfirm(text: string) {
    userSaid(text);
    if (isYes(text)) return void submit();
    if (isNo(text)) return restart();
    void say(hi.didNotCatch, true);
  }

  function restart() {
    setIssue("");
    setU(null);
    setAnswers({});
    setPhoto(null);
    setResult(null);
    setStep("issue");
    void say(hi.restart, true);
  }

  function description(): string {
    const parts = [issue];
    if (answers.duration) parts.push(`अवधि: ${answers.duration}`);
    if (answers.detail) parts.push(`विवरण: ${answers.detail}`);
    return parts.join("। ");
  }

  async function submit() {
    if (!u?.category || !loc) return;
    setStep("submitting");
    setBusy(true);
    try {
      const res = await fetch("/api/complaints", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          category: u.category,
          transcript: [issue, ...Object.values(answers)].join(" | "),
          description: description(),
          landmark: answers.landmark,
          lat: loc.lat,
          lng: loc.lng,
          photo,
          consent: true,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as CreateResponse;
      setResult(data);
      setStep("done");
      void say(data.merged ? hi.merged(data.complaint.id, data.complaint.reportCount) : hi.filed(data.complaint.id));
    } catch {
      setStep("confirm");
      void say("माफ़ कीजिए, शिकायत दर्ज नहीं हो पाई। कृपया दोबारा हाँ बोलिए।", true);
    } finally {
      setBusy(false);
    }
  }

  if (consent === false) {
    return (
      <div className="card space-y-3 text-center">
        <p>सहमति के बिना शिकायत दर्ज नहीं की जा सकती। आप कभी भी वापस आ सकते हैं।</p>
        <button className="btn-primary" onClick={() => setConsent(null)}>फिर से देखें</button>
      </div>
    );
  }

  const voiceStep = step === "issue" || step === "category" || step === "followup" || step === "photo" || step === "confirm";

  return (
    <div className="space-y-5">
      {consent === null && <ConsentModal onAgree={agree} onDecline={() => setConsent(false)} />}

      <h1 className="text-2xl font-bold">🎙️ शिकायत दर्ज करें</h1>

      <section className="card min-h-40 space-y-3" aria-live="polite">
        {log.length === 0 && <p className="text-[var(--muted)]">{hi.greet}</p>}
        {log.map((m, i) => (
          <p key={i} className={m.from === "bot" ? "bubble-bot" : "bubble-user"}>{m.text}</p>
        ))}
        {busy && <p className="bubble-bot animate-pulse">…</p>}
        <div ref={logEnd} />
      </section>

      {u?.category && step !== "done" && (
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="badge bg-[var(--brand-soft)] text-[var(--brand-strong)]">{CATEGORY_EMOJI[u.category]} {CATEGORY_HI[u.category]}</span>
          {u.department && <span className="badge bg-[var(--surface-2)]">🏛️ {u.department}</span>}
          {area && <span className="badge bg-[var(--surface-2)]">📍 {area.wardName} · {area.zoneName}</span>}
          <span className="badge bg-[var(--surface-2)]">{u.mode === "llm" ? "✨ AI" : "⚙️ बेसिक"}</span>
        </div>
      )}

      {step === "category" && (
        <div className="grid grid-cols-3 gap-2">
          {CATEGORIES.map((c) => (
            <button key={c} className="btn-secondary h-20 flex-col text-base" onClick={() => pickCategory(c)} disabled={busy}>
              <span className="text-2xl" aria-hidden>{CATEGORY_EMOJI[c]}</span>{CATEGORY_HI[c]}
            </button>
          ))}
        </div>
      )}

      {step === "location" && (
        <section className="card space-y-3">
          <MapPicker center={RANCHI_CENTER} value={loc} onChange={setLoc} existing={existing} />
          <p className="text-sm text-[var(--muted)]">
            🟠 आपकी जगह · 🔵 पहले से दर्ज खुली शिकायतें (100 मीटर के अंदर एक जैसी शिकायत मर्ज हो जाएगी)
          </p>
          {geoMsg && <p className="text-sm">{geoMsg}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn-secondary" onClick={locateMe}>📍 मेरी जगह</button>
            <button className="btn-primary flex-1" onClick={confirmLocation} disabled={!loc}>
              आगे बढ़ें {area ? `— ${area.wardName}` : ""}
            </button>
          </div>
        </section>
      )}

      {step === "photo" && (
        <div className="flex flex-wrap gap-3">
          <label className="btn-primary flex-1 cursor-pointer">
            📷 फ़ोटो जोड़ें
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
          <button className="btn-secondary" onClick={() => { userSaid("छोड़ें"); toConfirm(); }}>छोड़ें</button>
        </div>
      )}

      {step === "confirm" && u?.category && (
        <section className="card space-y-2">
          <h2 className="font-semibold">पुष्टि करें</h2>
          <p>{CATEGORY_EMOJI[u.category]} <b>{CATEGORY_HI[u.category]}</b> · {u.department}</p>
          <p>📍 {area?.wardName} ({area?.ward}) · {area?.zoneName}</p>
          {answers.landmark && <p>🏷️ {answers.landmark}</p>}
          <p className="text-[var(--muted)]">“{description()}”</p>
          {photo && <img src={photo} alt="शिकायत की फ़ोटो" className="h-32 rounded-xl object-cover" />}
          <div className="flex gap-3 pt-2">
            <button className="btn-primary flex-1" onClick={() => { userSaid("हाँ"); void submit(); }} disabled={busy}>✅ हाँ, दर्ज करें</button>
            <button className="btn-secondary" onClick={() => { userSaid("बदलें"); restart(); }}>बदलें</button>
          </div>
        </section>
      )}

      {voiceStep && (
        <VoiceInput
          supported={speech.supported}
          listening={speech.listening}
          interim={speech.interim}
          error={speech.error}
          onMic={onMic}
          onText={handleText}
          disabled={busy}
          placeholder={step === "issue" ? "जैसे: मेरे घर के बाहर की लाइट 3 दिन से खराब है" : undefined}
        />
      )}

      {step === "done" && result && (
        <div className="space-y-4">
          <section className="card space-y-2 text-center">
            <p className="text-sm text-[var(--muted)]">{result.merged ? "पहले से दर्ज समस्या में जोड़ा गया" : "शिकायत दर्ज हो गई"}</p>
            <p className="text-4xl font-bold tracking-wider text-[var(--brand)]">{result.complaint.id}</p>
            {result.merged && (
              <p className="font-semibold">👥 {result.complaint.reportCount} नागरिकों ने यह समस्या बताई · प्राथमिकता {result.complaint.priority}/5</p>
            )}
            <p>{result.sentence}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link href={`/status?id=${result.complaint.id}`} className="btn-primary">📋 स्थिति देखें</Link>
              <button className="btn-secondary" onClick={restart}>➕ नई शिकायत</button>
            </div>
          </section>
          <ChannelList channels={result.complaint.channels} title="RMC तक भेजें (हैंड-ऑफ़)" />
        </div>
      )}
    </div>
  );
}
