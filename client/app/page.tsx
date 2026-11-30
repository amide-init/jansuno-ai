import Link from "next/link";
import { CATEGORY_ART, VillageHero } from "@/components/Illustrations";
import { CATEGORY_HI, hi } from "@/lib/i18n/hi";
import { CATEGORIES } from "@/lib/types";

const STEPS = [
  { n: "१", title: "बोलिए", body: "माइक दबाइए और अपनी भाषा में समस्या बताइए।" },
  { n: "२", title: "जगह बताइए", body: "नक्शे पर जगह चुनिए — विभाग और वार्ड अपने-आप तय।" },
  { n: "३", title: "नंबर पाइए", body: "शिकायत नंबर मिलेगा। हम पूछते रहेंगे — ठीक हुआ?" },
];

export default function Home() {
  return (
    <div className="space-y-6">
      <section className="card overflow-hidden p-0">
        <VillageHero className="block h-auto w-full" title="गाँव का दृश्य — एक व्यक्ति अपनी शिकायत बोल रहा है" />
        <div className="flex flex-col items-center gap-4 px-5 pb-8 pt-4 text-center">
          <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{hi.tagline}</h1>
          <p className="max-w-lg text-[var(--muted)]">
            पढ़ना-लिखना ज़रूरी नहीं। बस बोलिए — जनसुनो आपकी बात सही विभाग तक पहुँचाएगा।
            <span className="block text-sm">Speak your civic complaint in Hindi. Get a tracked complaint ID in under 60 seconds.</span>
          </p>
          <Link
            href="/complaint?auto=1"
            className="mic-pulse grid h-32 w-32 place-items-center rounded-full bg-[var(--brand)] text-6xl text-white shadow-xl transition hover:bg-[var(--brand-strong)]"
            aria-label="शिकायत बोलना शुरू करें"
          >
            🎤
          </Link>
          <p className="text-xl font-bold">{hi.tapToSpeak}</p>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">किस बात की शिकायत?</h2>
        <div className="grid grid-cols-3 gap-3">
          {CATEGORIES.map((c) => {
            const Art = CATEGORY_ART[c];
            return (
              <Link key={c} href={`/complaint?auto=1&category=${c}`} className="pic-btn">
                <Art className="h-auto w-full" />
                <span className="text-center text-sm sm:text-base">{CATEGORY_HI[c]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="folk-band" aria-hidden />

      <section className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((s) => (
          <div key={s.n} className="card flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--ill-ochre)] text-xl font-bold text-[#2b1a10]">{s.n}</span>
            <div>
              <h3 className="font-bold">{s.title}</h3>
              <p className="text-sm text-[var(--muted)]">{s.body}</p>
            </div>
          </div>
        ))}
      </section>

      <section className="flex flex-wrap justify-center gap-3">
        <Link href="/status" className="btn-secondary">📋 शिकायत की स्थिति जानें</Link>
        <Link href="/dashboard" className="btn-secondary">📊 वार्ड डैशबोर्ड</Link>
      </section>
    </div>
  );
}
