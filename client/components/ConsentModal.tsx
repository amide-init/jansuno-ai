"use client";
// Consent + identity choice: link this complaint to my number, or stay anonymous.
import Link from "next/link";
import { useState } from "react";
import { hi } from "@/lib/i18n/hi";
import { useSession } from "@/lib/session";

interface Props {
  onAgree: (anonymous: boolean) => void;
  onDecline: () => void;
}

export default function ConsentModal({ onAgree, onDecline }: Props) {
  const { session } = useSession();
  const [anonymous, setAnonymous] = useState(false);
  const anon = anonymous || !session;

  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center overflow-y-auto bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="card card-lift max-w-md space-y-4">
        <div className="flex items-center gap-3">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--leaf-soft)] text-3xl" aria-hidden>🔒</span>
          <h2 id="consent-title" className="text-2xl font-extrabold">{hi.consentTitle}</h2>
        </div>
        <ul className="grid grid-cols-3 gap-2 text-center text-sm font-semibold">
          <li className="rounded-xl bg-[var(--brand-soft)] p-2"><span className="block text-2xl" aria-hidden>🗣️</span>आवाज़</li>
          <li className="rounded-xl bg-[var(--ochre-soft)] p-2"><span className="block text-2xl" aria-hidden>📍</span>जगह</li>
          <li className="rounded-xl bg-[var(--sky-soft)] p-2"><span className="block text-2xl" aria-hidden>📷</span>फ़ोटो</li>
        </ul>
        <p className="text-[15px] leading-relaxed">{hi.consentBody}</p>

        <fieldset className="space-y-2">
          <legend className="font-display mb-1 text-lg font-bold">शिकायत किसके नाम से?</legend>
          {session ? (
            <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 ${!anonymous ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--line)]"}`}>
              <input type="radio" name="who" className="h-5 w-5 accent-[var(--brand)]" checked={!anonymous} onChange={() => setAnonymous(false)} />
              <span><b>📱 मेरे नंबर से</b> (+91 {session.phone})<span className="block text-sm text-[var(--muted)]">“मेरी शिकायतें” में ट्रैक करें, फ़ॉलो-अप पाएँ</span></span>
            </label>
          ) : (
            <Link href="/login?next=/complaint" className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-[var(--line)] p-3 hover:border-[var(--brand)]">
              <span className="text-2xl" aria-hidden>📱</span>
              <span><b>लॉगिन करें</b><span className="block text-sm text-[var(--muted)]">अपनी शिकायतें ट्रैक करने और फ़ॉलो-अप के लिए</span></span>
            </Link>
          )}
          <label className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 ${anon ? "border-[var(--brand)] bg-[var(--brand-soft)]" : "border-[var(--line)]"}`}>
            <input type="radio" name="who" className="h-5 w-5 accent-[var(--brand)]" checked={anon} onChange={() => setAnonymous(true)} />
            <span><b>🕶️ गुमनाम</b><span className="block text-sm text-[var(--muted)]">आपका नाम/नंबर नहीं जुड़ेगा — सिर्फ़ शिकायत नंबर से ट्रैक</span></span>
          </label>
        </fieldset>

        <div className="flex gap-3">
          <button type="button" className="btn-primary flex-1" onClick={() => onAgree(anon)} autoFocus>
            {hi.consentAgree}
          </button>
          <button type="button" className="btn-secondary" onClick={onDecline}>
            {hi.consentDecline}
          </button>
        </div>
      </div>
    </div>
  );
}
