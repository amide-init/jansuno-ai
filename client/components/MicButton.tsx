"use client";
import { hi } from "@/lib/i18n/hi";

interface Props {
  listening: boolean;
  disabled?: boolean;
  onClick: () => void;
  size?: "lg" | "md";
}

export default function MicButton({ listening, disabled, onClick, size = "lg" }: Props) {
  const dim = size === "lg" ? "h-28 w-28" : "h-16 w-16";
  const icon = size === "lg" ? "h-12 w-12" : "h-8 w-8";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={listening ? hi.listening : hi.tapToSpeak}
      aria-pressed={listening}
      className={`relative grid place-items-center rounded-full ${dim} text-white shadow-xl ring-8 transition
        ${listening ? "mic-pulse bg-gradient-to-b from-red-500 to-red-700 ring-red-100" : "bg-gradient-to-b from-[#d9592f] to-[var(--brand)] ring-[var(--ochre-soft)] hover:scale-105"}
        disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100
        focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]`}
    >
      {listening ? (
        <span className="flex h-10 items-end gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="w-1.5 animate-pulse rounded-full bg-white" style={{ height: `${[40, 80, 100, 70, 45][i]}%`, animationDelay: `${i * 120}ms` }} />
          ))}
        </span>
      ) : (
        <svg viewBox="0 0 24 24" className={icon} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
          <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
        </svg>
      )}
    </button>
  );
}
