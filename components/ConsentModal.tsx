"use client";
import { hi } from "@/lib/i18n/hi";

export default function ConsentModal({ onAgree, onDecline }: { onAgree: () => void; onDecline: () => void }) {
  return (
    <div className="fixed inset-0 z-[1000] grid place-items-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="card max-w-md space-y-4">
        <h2 id="consent-title" className="text-xl font-bold">🔒 {hi.consentTitle}</h2>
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
