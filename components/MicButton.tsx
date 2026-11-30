"use client";
import { hi } from "@/lib/i18n/hi";

interface Props {
  listening: boolean;
  disabled?: boolean;
  onClick: () => void;
  size?: "lg" | "md";
}

export default function MicButton({ listening, disabled, onClick, size = "lg" }: Props) {
  const dim = size === "lg" ? "h-28 w-28 text-5xl" : "h-16 w-16 text-3xl";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={listening ? hi.listening : hi.tapToSpeak}
      aria-pressed={listening}
      className={`relative grid place-items-center rounded-full ${dim} text-white shadow-lg transition
        ${listening ? "bg-red-600 mic-pulse" : "bg-[var(--brand)] hover:bg-[var(--brand-strong)]"}
        disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]`}
    >
      <span aria-hidden>{listening ? "⏹" : "🎤"}</span>
    </button>
  );
}
