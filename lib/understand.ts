import { classifyText, extractDuration, followUpsFor } from "@/lib/classifier";
import { llmUnderstand } from "@/lib/llm";
import { getAdapter } from "@/lib/router";
import type { Understanding } from "@/lib/types";

/** Text → category, department and follow-up questions. LLM first, rules as fallback. */
export async function understand(text: string): Promise<Understanding> {
  const rules = classifyText(text);
  const llm = await llmUnderstand(text);

  const category = llm?.category ?? rules.category;
  const mode = llm ? "llm" : "basic";
  const duration = llm?.duration ?? extractDuration(text);
  const landmark = llm?.landmark;

  return {
    category,
    confidence: llm?.category ? 0.9 : rules.confidence,
    department: category ? getAdapter().departmentFor(category) : null,
    followUps: category ? followUpsFor(category, { duration, landmark }) : [],
    duration,
    landmark,
    summary: llm?.summary,
    mode,
  };
}
