// Rule-based Hindi / Hinglish complaint classifier. This is the no-key fallback,
// so the full core flow works without any LLM.
import type { Category, FollowUpQuestion } from "@/lib/types";

type Rule = [keyword: string, weight: number];

// Strong keywords weigh 3, supporting ones 1–2. "सड़क" (road) is weak because
// "सड़क पर कूड़ा" (garbage on the road) is a garbage complaint.
const RULES: Record<Category, Rule[]> = {
  streetlight: [
    ["स्ट्रीट लाइट", 4], ["स्ट्रीटलाइट", 4], ["बत्ती", 3], ["लाइट", 3], ["बल्ब", 3], ["लैंप", 3],
    ["खंभा", 2], ["खंभे", 2], ["पोल", 1], ["अंधेरा", 2], ["अंधेरे", 2], ["रोशनी", 2], ["जलती नहीं", 2], ["बुझी", 2],
    ["street light", 4], ["streetlight", 4], ["light", 3], ["batti", 3], ["bulb", 3], ["lamp", 3],
    ["khamba", 2], ["andhera", 2], ["roshni", 2],
  ],
  garbage: [
    ["कूड़ा", 4], ["कूड़े", 4], ["कूडा", 4], ["कचरा", 4], ["कचरे", 4], ["गंदगी", 3], ["बदबू", 3], ["डस्टबिन", 3],
    ["कूड़ेदान", 3], ["सफ़ाई", 2], ["सफाई", 2], ["ढेर", 1], ["नाली", 1], ["मक्खी", 1],
    ["garbage", 4], ["kachra", 4], ["kachara", 4], ["kooda", 4], ["kuda", 4], ["waste", 3], ["trash", 3],
    ["dustbin", 3], ["gandagi", 3], ["gandgi", 3], ["badbu", 3], ["safai", 2], ["safaai", 2],
  ],
  road_damage: [
    ["गड्ढा", 4], ["गड्ढे", 4], ["गढ्ढा", 4], ["गड्डा", 4], ["गड़्ढा", 4], ["टूटी सड़क", 4], ["सड़क टूटी", 4],
    ["सड़क", 1], ["सडक", 1], ["रास्ता", 1], ["रोड", 1], ["टूटी", 1], ["टूटा", 1], ["धंस", 2], ["दरार", 2],
    ["pothole", 4], ["gaddha", 4], ["gadda", 4], ["khadda", 4], ["road", 1], ["sadak", 1], ["crack", 2], ["broken road", 4],
  ],
};

const THRESHOLD = 2;

export function normalize(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[।,.!?;:"'()\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NORMALIZED_RULES = Object.fromEntries(
  Object.entries(RULES).map(([cat, rules]) => [cat, rules.map(([k, w]) => [normalize(k), w] as Rule)]),
) as Record<Category, Rule[]>;

export interface RuleResult {
  category: Category | null;
  confidence: number;
  scores: Record<Category, number>;
}

export function classifyText(text: string): RuleResult {
  const t = ` ${normalize(text)} `;
  const scores = { streetlight: 0, garbage: 0, road_damage: 0 } as Record<Category, number>;
  for (const cat of Object.keys(NORMALIZED_RULES) as Category[]) {
    for (const [keyword, weight] of NORMALIZED_RULES[cat]) {
      if (t.includes(keyword)) scores[cat] += weight;
    }
  }
  const ranked = (Object.entries(scores) as [Category, number][]).sort((a, b) => b[1] - a[1]);
  const [best, second] = ranked;
  if (best[1] < THRESHOLD) return { category: null, confidence: 0, scores };
  const confidence = Math.min(1, (best[1] - second[1] + 1) / (best[1] + 1));
  return { category: best[0], confidence: Number(confidence.toFixed(2)), scores };
}

const NUMBER_WORDS: Record<string, string> = {
  एक: "1", दो: "2", तीन: "3", चार: "4", पांच: "5", पाँच: "5", छह: "6", सात: "7", आठ: "8", दस: "10",
  ek: "1", do: "2", teen: "3", char: "4", paanch: "5", panch: "5",
};

/** Pull a duration like "3 दिन", "दो हफ्ते", "ek mahina" out of free speech. */
export function extractDuration(text: string): string | undefined {
  const t = normalize(text);
  const unit = "(दिन|दिनों|हफ्ते|हफ़्ते|हफ्ता|हफ़्ता|सप्ताह|महीने|महीना|महीनों|din|hafte|hafta|mahina|mahine|days?|weeks?|months?)";
  const num = `(\\d+|${Object.keys(NUMBER_WORDS).join("|")}|कई|कुछ|kai|kuch)`;
  const match = t.match(new RegExp(`${num}\\s*${unit}`, "u"));
  if (match) {
    const n = NUMBER_WORDS[match[1]] ?? match[1];
    return `${n} ${match[2]}`;
  }
  if (/(कल से|kal se|yesterday)/.test(t)) return "1 दिन";
  if (/(आज से|aaj se|today)/.test(t)) return "आज";
  return undefined;
}

const QUESTIONS: Record<Category, FollowUpQuestion[]> = {
  streetlight: [
    { key: "duration", question: "लाइट कितने दिनों से खराब है?" },
    { key: "landmark", question: "पास में कोई पहचान की जगह बताइए — जैसे दुकान, मंदिर या स्कूल।" },
  ],
  garbage: [
    { key: "duration", question: "कितने दिनों से कूड़ा नहीं उठाया गया है?" },
    { key: "landmark", question: "पास में कोई पहचान की जगह बताइए — जैसे दुकान, मंदिर या स्कूल।" },
  ],
  road_damage: [
    { key: "detail", question: "गड्ढा कितना बड़ा है — छोटा, बड़ा, या पूरी सड़क टूटी है?" },
    { key: "landmark", question: "पास में कोई पहचान की जगह बताइए — जैसे दुकान, मंदिर या स्कूल।" },
  ],
};

/** Canned follow-ups, skipping anything the citizen already told us. */
export function followUpsFor(category: Category, known: { duration?: string; landmark?: string }): FollowUpQuestion[] {
  return QUESTIONS[category].filter((q) => !(q.key === "duration" && known.duration) && !(q.key === "landmark" && known.landmark));
}
