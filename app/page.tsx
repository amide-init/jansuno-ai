import Link from "next/link";
import { CATEGORY_EMOJI, CATEGORY_HI, hi } from "@/lib/i18n/hi";
import { CATEGORIES } from "@/lib/types";

const FEATURES = [
  { icon: "🧭", title: "सही विभाग तक", body: "श्रेणी, विभाग, वार्ड और ज़ोन अपने-आप तय — RMC के मौजूदा चैनलों से हैंड-ऑफ़।" },
  { icon: "🔁", title: "डुप्लिकेट मर्ज", body: "एक ही गड्ढे की कई शिकायतें = एक प्राथमिकता वाली समस्या।" },
  { icon: "📞", title: "फ़ॉलो-अप हम करेंगे", body: "कुछ दिन बाद पूछेंगे — ठीक हुआ? नहीं तो ज़ोनल अधिकारी तक एस्केलेशन।" },
  { icon: "🗣️", title: "आवाज़ से स्थिति", body: "बस पूछिए — मेरी शिकायत का क्या हुआ?" },
];

export default function Home() {
  return (
    <div className="space-y-8">
      <section className="card flex flex-col items-center gap-5 py-10 text-center">
        <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{hi.tagline}</h1>
        <p className="max-w-lg text-[var(--muted)]">
          अपनी भाषा में बोलिए — जनसुनो आपकी शिकायत समझेगा, सही विभाग तक पहुँचाएगा, और शिकायत नंबर देगा।
          <span className="block text-sm">Speak your civic complaint in Hindi. Get a tracked complaint ID in under 60 seconds.</span>
        </p>
        <Link
          href="/complaint?auto=1"
          className="grid h-32 w-32 place-items-center rounded-full bg-[var(--brand)] text-6xl text-white shadow-xl transition hover:bg-[var(--brand-strong)] mic-pulse"
          aria-label="शिकायत बोलना शुरू करें"
        >
          🎤
        </Link>
        <p className="text-lg font-semibold">{hi.tapToSpeak}</p>
        <div className="flex flex-wrap justify-center gap-2">
          {CATEGORIES.map((c) => (
            <span key={c} className="badge bg-[var(--brand-soft)] text-[var(--brand-strong)]">
              {CATEGORY_EMOJI[c]} {CATEGORY_HI[c]}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/status" className="btn-secondary">📋 शिकायत की स्थिति जानें</Link>
          <Link href="/dashboard" className="btn-secondary">📊 वार्ड डैशबोर्ड</Link>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <div key={f.title} className="card">
            <p className="text-2xl" aria-hidden>{f.icon}</p>
            <h2 className="mt-1 font-semibold">{f.title}</h2>
            <p className="text-sm text-[var(--muted)]">{f.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
