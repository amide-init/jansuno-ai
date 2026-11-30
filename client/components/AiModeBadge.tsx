"use client";
import { useEffect, useState } from "react";

export default function AiModeBadge() {
  const [mode, setMode] = useState<"llm" | "basic" | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { aiMode: "llm" | "basic" }) => setMode(d.aiMode))
      .catch(() => setMode("basic"));
  }, []);

  if (!mode) return null;
  return mode === "llm" ? (
    <span className="badge bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200">✨ AI मोड · 🔥 Firebase</span>
  ) : (
    <span
      className="badge bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200"
      title="OPENAI_API_KEY not set — using built-in Hindi keyword understanding"
    >
      ⚙️ AI key not set<span className="hidden sm:inline"> · बेसिक मोड · 🔥 Firebase</span>
    </span>
  );
}
