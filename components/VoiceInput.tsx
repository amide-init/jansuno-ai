"use client";
// Mic button + live transcript + typed fallback. Every voice step uses this.
import { useState } from "react";
import MicButton from "@/components/MicButton";
import { hi } from "@/lib/i18n/hi";

interface Props {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  onMic: () => void;
  onText: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

export default function VoiceInput({ supported, listening, interim, error, onMic, onText, disabled, placeholder }: Props) {
  const [typed, setTyped] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = typed.trim();
    if (!t) return;
    setTyped("");
    onText(t);
  }

  return (
    <div className="flex flex-col items-center gap-4">
      {supported ? (
        <>
          <MicButton listening={listening} onClick={onMic} disabled={disabled} />
          <p className="min-h-6 text-center text-[var(--muted)]" aria-live="polite">
            {listening ? interim || hi.listening : hi.tapToSpeak}
          </p>
        </>
      ) : (
        <p className="rounded-xl bg-amber-100 p-3 text-sm text-amber-900">{hi.noSpeech}</p>
      )}
      {error && <p className="text-sm text-red-600">माइक त्रुटि: {error === "not-allowed" ? "माइक की अनुमति दीजिए" : error}</p>}
      <form onSubmit={submit} className="flex w-full gap-2">
        <input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={placeholder ?? hi.typeInstead}
          disabled={disabled}
          className="input min-w-0 flex-1"
          aria-label={placeholder ?? hi.typeInstead}
        />
        <button type="submit" className="btn-secondary" disabled={disabled || !typed.trim()}>
          {hi.send}
        </button>
      </form>
    </div>
  );
}
