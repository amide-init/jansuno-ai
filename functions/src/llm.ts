// Optional OpenAI "brain" for the agent. Every helper returns null when no key
// is set or the call fails, so the graph falls back to rule-based nodes.
import { ChatOpenAI } from "@langchain/openai";
import { z } from "zod";
import { getEnv } from "./env";
import type { FollowUpQuestion } from "./domain/types";

let cached: ChatOpenAI | null | undefined;

export function getModel(): ChatOpenAI | null {
  if (cached !== undefined) return cached;
  const { openaiApiKey, openaiModel } = getEnv();
  cached = openaiApiKey ? new ChatOpenAI({ model: openaiModel, apiKey: openaiApiKey, timeout: 8000, maxRetries: 1 }) : null;
  return cached;
}

const UnderstandingSchema = z.object({
  intent: z.enum(["file", "status", "other"]).describe("file = new civic complaint; status = asking about an existing complaint"),
  category: z.enum(["streetlight", "garbage", "road_damage", "none"]),
  complaintId: z.string().describe("complaint number if the citizen said one, else empty"),
  duration: z.string().describe("how long the problem has existed, if said, else empty"),
  landmark: z.string().describe("nearby landmark if said, else empty"),
  summary: z.string().describe("one short Hindi sentence summarising the problem"),
});

export type LlmUnderstanding = z.infer<typeof UnderstandingSchema>;

export async function llmUnderstand(text: string): Promise<LlmUnderstanding | null> {
  const model = getModel();
  if (!model) return null;
  try {
    return await model.withStructuredOutput(UnderstandingSchema, { name: "understand_complaint" }).invoke([
      {
        role: "system",
        content:
          "You are JanSuno, a Hindi voice assistant for civic complaints in Ranchi, India. " +
          "Citizens may be elderly, rural or low-literacy and speak Hindi or Hinglish. Extract the fields precisely.",
      },
      { role: "user", content: text },
    ]);
  } catch (err) {
    console.warn("[llm] understand fallback:", (err as Error).message);
    return null;
  }
}

/** Let the model phrase the next follow-up question warmly, in simple Hindi. */
export async function llmPhraseQuestion(q: FollowUpQuestion, context: string): Promise<string | null> {
  const model = getModel();
  if (!model) return null;
  try {
    const res = await model.invoke([
      {
        role: "system",
        content:
          "You are JanSuno, a kind Hindi voice assistant. Rephrase the given question in very simple, warm, spoken Hindi " +
          "(max 20 words), using the complaint context. Reply with the question only.",
      },
      { role: "user", content: `Context: ${context}\nQuestion to ask: ${q.question}` },
    ]);
    const text = typeof res.content === "string" ? res.content.trim() : "";
    return text && text.length < 200 ? text : null;
  } catch (err) {
    console.warn("[llm] phrase fallback:", (err as Error).message);
    return null;
  }
}
