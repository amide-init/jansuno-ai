import Link from "next/link";
import { CATEGORY_ART, MapPinArt, SpeakArt, TicketArt, VillageHero } from "@/components/Illustrations";
import LiveStats from "@/components/LiveStats";
import { CATEGORY_HI } from "@/lib/i18n/hi";
import { CATEGORIES, type Category } from "@/lib/types";

const TILE_BG: Record<Category, string> = {
  streetlight: "bg-[var(--ochre-soft)]",
  garbage: "bg-[var(--leaf-soft)]",
  road_damage: "bg-[var(--brand-soft)]",
};

const STEPS = [
  { Art: SpeakArt, n: "१", title: "बोलिए", body: "माइक दबाइए, अपनी भाषा में समस्या बताइए।" },
  { Art: MapPinArt, n: "२", title: "जगह बताइए", body: "नक्शे पर टैप — विभाग और वार्ड अपने-आप तय।" },
  { Art: TicketArt, n: "३", title: "नंबर पाइए", body: "शिकायत नंबर मिलेगा, हम ख़ुद पूछेंगे — ठीक हुआ?" },
];

const PROMISES = [
  { icon: "📵", text: "कोई ऐप नहीं" },
  { icon: "📝", text: "कोई फ़ॉर्म नहीं" },
  { icon: "🗣️", text: "अपनी भाषा में" },
  { icon: "🔔", text: "फ़ॉलो-अप हम करेंगे" },
];

export default function Home() {
  return (
    <div className="space-y-8">
      {/* Hero */}
      <section className="card card-lift overflow-hidden p-0">
        <div className="relative">
          <VillageHero className="block h-auto w-full" title="गाँव का दृश्य — एक व्यक्ति अपनी शिकायत बोल रहा है" />
          <span className="badge absolute left-3 top-3 bg-white/90 text-[var(--brand-strong)] shadow">📍 रांची · हिंदी</span>
        </div>
        <div className="flex flex-col items-center gap-5 px-5 pb-8 pt-6 text-center">
          <h1 className="text-[2rem] font-extrabold leading-[1.15] sm:text-5xl">
            आपकी आवाज़। <span className="text-[var(--brand)]">आपकी शिकायत।</span> आपका शहर।
          </h1>
          <p className="max-w-md text-lg text-[var(--muted)]">
            पढ़ना-लिखना ज़रूरी नहीं। बस बोलिए — जनसुनो आपकी बात सही विभाग तक पहुँचाएगा।
          </p>

          <Link
            href="/complaint?auto=1"
            className="group relative grid h-36 w-36 place-items-center rounded-full bg-gradient-to-b from-[#d9592f] to-[var(--brand)] text-white shadow-xl ring-8 ring-[var(--ochre-soft)] mic-pulse transition hover:scale-105"
            aria-label="शिकायत बोलना शुरू करें"
          >
            <svg viewBox="0 0 24 24" className="h-16 w-16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8" />
            </svg>
          </Link>
          <div>
            <p className="font-display text-2xl font-extrabold">दबाइए और बोलिए</p>
            <p className="text-sm text-[var(--muted)]">Tap and speak your complaint in Hindi — tracked ID in under 60 seconds</p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {PROMISES.map((p) => (
              <span key={p.text} className="chip"><span aria-hidden>{p.icon}</span>{p.text}</span>
            ))}
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="space-y-3">
        <h2 className="section-title"><span aria-hidden>👇</span> किस बात की शिकायत?</h2>
        <div className="grid grid-cols-3 gap-3">
          {CATEGORIES.map((c) => {
            const Art = CATEGORY_ART[c];
            return (
              <Link key={c} href={`/complaint?auto=1&category=${c}`} className={`pic-btn ${TILE_BG[c]}`}>
                <Art className="h-auto w-full drop-shadow-sm" />
                <span className="text-center text-base leading-tight sm:text-lg">{CATEGORY_HI[c]}</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="card space-y-5">
        <h2 className="section-title"><span aria-hidden>🪔</span> कैसे काम करता है?</h2>
        <ol className="grid gap-5 sm:grid-cols-3">
          {STEPS.map(({ Art, n, title, body }) => (
            <li key={n} className="flex items-center gap-4 sm:flex-col sm:text-center">
              <div className="relative shrink-0">
                <Art className="float h-20 w-20 overflow-hidden rounded-full sm:h-24 sm:w-24" />
                <span className="font-display absolute -right-1 -top-1 grid h-8 w-8 place-items-center rounded-full bg-[var(--brand)] text-lg font-extrabold text-white ring-4 ring-white">{n}</span>
              </div>
              <div>
                <h3 className="text-lg font-extrabold">{title}</h3>
                <p className="text-sm text-[var(--muted)]">{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Live numbers */}
      <section className="space-y-3">
        <h2 className="section-title"><span aria-hidden>📢</span> रांची की आवाज़</h2>
        <LiveStats />
      </section>

      <section className="card flex flex-col items-center gap-3 bg-[var(--surface-2)] text-center sm:flex-row sm:text-left">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white text-3xl shadow-sm" aria-hidden>📱</span>
        <div className="flex-1">
          <h2 className="text-lg font-extrabold">अपनी शिकायतें ट्रैक करें — या गुमनाम रहें</h2>
          <p className="text-sm text-[var(--muted)]">मोबाइल नंबर से लॉगिन करें तो फ़ॉलो-अप और एस्केलेशन आपके हाथ में। नाम नहीं बताना? गुमनाम शिकायत भी कर सकते हैं।</p>
        </div>
        <Link href="/my" className="btn-primary shrink-0">👤 मेरी शिकायतें</Link>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Link href="/status" className="pic-btn flex-row justify-center py-4 text-base">📋 शिकायत की स्थिति</Link>
        <Link href="/dashboard" className="pic-btn flex-row justify-center py-4 text-base">📊 वार्ड डैशबोर्ड</Link>
      </section>
    </div>
  );
}
