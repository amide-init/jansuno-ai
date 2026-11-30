// Server env with safe defaults. Nothing here is required to run.
const PLACEHOLDERS = new Set(["", "your-openai-api-key-here", "your-api-key-here", "changeme", "xxx", "your-session-secret-here"]);

function read(key: string, fallback = ""): string {
  return (process.env[key] ?? "").trim() || fallback;
}

export function getEnv() {
  const key = read("OPENAI_API_KEY");
  return {
    openaiApiKey: PLACEHOLDERS.has(key) ? "" : key,
    openaiModel: read("OPENAI_MODEL", "gpt-6-luna"),
    city: read("CITY", "ranchi"),
    sessionSecret: PLACEHOLDERS.has(read("SESSION_SECRET")) ? "" : read("SESSION_SECRET"),
  };
}

export type AiMode = "llm" | "basic";
export const getAiMode = (): AiMode => (getEnv().openaiApiKey ? "llm" : "basic");
