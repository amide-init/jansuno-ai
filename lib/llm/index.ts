// Optional OpenAI understanding. Returns null when OPENAI_API_KEY is not set or
// on any failure, so callers always fall back to the rule-based classifier.
import { getEnv } from "@/lib/env";
import { CATEGORIES, type Category } from "@/lib/types";

export interface LlmUnderstanding {
  category: Category | null;
  summary?: string;
  landmark?: string;
  duration?: string;
}

// The only model JanSuno uses. Not configurable on purpose.
export const OPENAI_MODEL = "gpt-6-luna";

const TIMEOUT_MS = 8000;

const SYSTEM_PROMPT = `You are JanSuno, a civic complaint assistant for Ranchi, India.
The citizen speaks Hindi or Hinglish. Classify the complaint into exactly one category:
"streetlight", "garbage", "road_damage", or null if it is none of these.
Return ONLY a JSON object:
{"category": <string|null>, "summary": "<one short Hindi sentence>", "landmark": "<landmark if mentioned, else empty>", "duration": "<how long the problem has existed, if mentioned, else empty>"}`;

export async function llmUnderstand(text: string): Promise<LlmUnderstanding | null> {
  const { openaiApiKey } = getEnv();
  if (!openaiApiKey) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${openaiApiKey}` },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;

    const category = CATEGORIES.includes(parsed.category as Category) ? (parsed.category as Category) : null;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);
    return { category, summary: str(parsed.summary), landmark: str(parsed.landmark), duration: str(parsed.duration) };
  } catch (err) {
    console.warn("[openai] falling back to basic mode:", (err as Error).message);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
