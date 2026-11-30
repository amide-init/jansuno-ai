// Single place for server-side env reads. Every value has a safe default so the
// app runs with no .env file and no API keys (hackathon hard rule).

export type AiMode = "llm" | "basic";

const PLACEHOLDERS = new Set(["", "your-openai-api-key-here", "your-api-key-here", "changeme", "xxx"]);

function read(key: string, fallback = ""): string {
  const value = (process.env[key] ?? "").trim();
  return value || fallback;
}

export function getEnv() {
  const key = read("OPENAI_API_KEY");
  return {
    openaiApiKey: PLACEHOLDERS.has(key) ? "" : key,
    databasePath: read("DATABASE_PATH", "./data/jansuno.db"),
    city: read("CITY", "ranchi"),
  };
}

export function getAiMode(): AiMode {
  return getEnv().openaiApiKey ? "llm" : "basic";
}
