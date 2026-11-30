"use client";
import { hi } from "@/lib/i18n/hi";

export default function ConsentModal({ onAgree, onDecline }: { onAgree: () => void; onDecline: () => void }) {
  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="consent-title">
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
        <p className="leading-relaxed">{hi.consentBody}</p>
        <div className="flex gap-3">
          <button type="button" className="btn-primary flex-1" onClick={onAgree} autoFocus>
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
