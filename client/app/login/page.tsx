"use client";
// Phone + OTP login. Optional: citizens can always file anonymously instead.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { setSession, useSession } from "@/lib/session";

type Step = "phone" | "otp";

const BENEFITS = [
  { icon: "📋", text: "अपनी सारी शिकायतें एक जगह" },
  { icon: "🔔", text: "फ़ॉलो-अप — ठीक हुआ या नहीं" },
  { icon: "⬆️", text: "ठीक न हो तो सीधे एस्केलेशन" },
];

export default function LoginPage() {
  const router = useRouter();
  const { session, ready } = useSession();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [masked, setMasked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState("/my");

  useEffect(() => {
    const n = new URLSearchParams(window.location.search).get("next");
    if (n && n.startsWith("/")) setNext(n);
  }, []);

  useEffect(() => {
    if (ready && session) router.replace(next);
  }, [ready, session, next, router]);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/otp", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone }) });
      const d = await res.json();
      if (!res.ok) return setError(d.error === "invalid_phone" ? "कृपया सही 10 अंकों का मोबाइल नंबर डालिए।" : "OTP नहीं भेजा जा सका, दोबारा कोशिश करें।");
      setMasked(d.phone);
      setDemoOtp(d.demoOtp ?? null);
      setStep("otp");
    } catch {
      setError("सर्वर से संपर्क नहीं हो पाया।");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, otp }) });
      const d = await res.json();
      if (!res.ok) {
        const msg: Record<string, string> = { wrong: "OTP गलत है।", expired: "OTP की समय-सीमा ख़त्म — नया OTP लीजिए।", too_many: "बहुत बार गलत OTP — नया OTP लीजिए।" };
        return setError(msg[d.error] ?? "लॉगिन नहीं हो पाया।");
      }
      setSession({ token: d.token, phone: d.user.phone });
      router.replace(next);
    } catch {
      setError("सर्वर से संपर्क नहीं हो पाया।");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="flex items-center gap-3">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--ochre-soft)] text-3xl" aria-hidden>📱</span>
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">मोबाइल नंबर से लॉगिन</h1>
          <p className="text-sm text-[var(--muted)]">पासवर्ड नहीं — बस नंबर और OTP</p>
        </div>
      </div>

      <ul className="grid gap-2">
        {BENEFITS.map((b) => (
          <li key={b.text} className="chip justify-start py-2 text-base"><span aria-hidden className="text-xl">{b.icon}</span>{b.text}</li>
        ))}
      </ul>

      <section className="card card-lift space-y-4">
        {step === "phone" ? (
          <form onSubmit={requestOtp} className="space-y-3">
            <label htmlFor="phone" className="font-display block text-lg font-bold">अपना मोबाइल नंबर</label>
            <div className="flex items-center gap-2">
              <span className="input grid place-items-center px-4 font-bold">+91</span>
              <input
                id="phone" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210"
                value={phone} onChange={(e) => setPhone(e.target.value)}
                className="input min-w-0 flex-1 text-xl tracking-widest" maxLength={14} required autoFocus
              />
            </div>
            <button className="btn-primary w-full" disabled={busy}>{busy ? "भेज रहे हैं…" : "OTP भेजें"}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="space-y-3">
            <p>OTP भेजा गया: <b>+91 {masked}</b> <button type="button" className="ml-1 text-sm text-[var(--brand)] underline" onClick={() => { setStep("phone"); setOtp(""); }}>नंबर बदलें</button></p>
            {demoOtp && (
              <p className="rounded-xl border-2 border-dashed border-[var(--ochre)] bg-[var(--ochre-soft)] p-3 text-sm">
                ⚙️ <b>SMS key not set</b> — डेमो मोड। आपका OTP: <span className="font-display text-xl font-extrabold tracking-[0.3em]">{demoOtp}</span>
              </p>
            )}
            <label htmlFor="otp" className="font-display block text-lg font-bold">6 अंकों का OTP</label>
            <input
              id="otp" inputMode="numeric" autoComplete="one-time-code" placeholder="••••••"
              value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="input w-full text-center text-2xl tracking-[0.5em]" required autoFocus
            />
            <button className="btn-primary w-full" disabled={busy || otp.length !== 6}>{busy ? "जाँच रहे हैं…" : "लॉगिन करें"}</button>
          </form>
        )}
        {error && <p className="rounded-xl bg-red-50 p-3 text-red-800" role="alert">{error}</p>}
      </section>

      <div className="card space-y-2 bg-[var(--surface-2)] text-center">
        <p className="font-display text-lg font-bold">🕶️ नाम नहीं बताना चाहते?</p>
        <p className="text-sm text-[var(--muted)]">बिना लॉगिन गुमनाम शिकायत करें — शिकायत नंबर से स्थिति जान सकते हैं।</p>
        <Link href="/complaint?auto=1" className="btn-secondary">गुमनाम शिकायत करें</Link>
      </div>
    </div>
  );
}
