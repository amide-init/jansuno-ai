# AGENTS.md: Instructions for AI coding agents

This file is the single source of truth for any AI coding tool working on this repo, such as Claude Code, Cursor or Codex. `CLAUDE.md` points here.

## Project

**JanSuno AI** is a Hindi voice-first civic grievance copilot for Ranchi. A citizen speaks a complaint, JanSuno categorizes it, asks follow-ups, takes a map pin, routes it to the right RMC department and channel, issues a complaint ID, and later handles status checks, follow-up and escalation by voice.

Read these files before building anything:
- `PRD.md`: what to build and the MVP scope
- `ARCHITECTURE.md`: how it fits together
- `TASKS.md`: what to do next, in order

## 🚨 Hard rules (the submission fails if any one is broken)

1. **`docker compose up --build` must start the app**, with no other steps.
2. The app is served on **port 3000** (`ports: - "3000:3000"`), and opening it shows the JanSuno home screen.
3. **No secret keys are required to start.** The main screen and the complete core flow must work with zero env vars. Any key-dependent feature degrades gracefully and shows "key not set."
4. **The app must run without a `.env` file.** Every env var has a safe default in code. Document vars in `.env.example` with placeholders only.
5. **Never commit `.env`** or real keys.
6. The repo must contain substantial original code (300+ lines). Don't paste templates.

Before saying any task is "done," check the definition of done below.

## Stack

| Layer | Choice |
|---|---|
| Framework | **Next.js 15** (App Router) + **TypeScript (strict)** |
| Styling | Tailwind CSS |
| API | Next.js Route Handlers under `app/api/*` |
| DB | SQLite via `better-sqlite3`, file at `DATABASE_PATH` (default `./data/jansuno.db`), auto-created and seeded on first run |
| Speech | Browser **Web Speech API**: `SpeechRecognition` (`lang="hi-IN"`) + `speechSynthesis` |
| AI (optional) | **OpenAI only**, via `lib/llm/` (Chat Completions, JSON mode, model fixed to `gpt-6-luna`). If no `OPENAI_API_KEY` is set, use the rule-based classifier in `lib/classifier/` |
| Map | Leaflet + OpenStreetMap tiles (no key) |
| Container | Single service, Next.js `output: "standalone"`, Node 20 alpine/slim |

## Folder layout

```
app/
  page.tsx                 # Home: big mic button, "file complaint" / "check status"
  complaint/page.tsx       # Conversational filing flow
  status/page.tsx          # Status by voice / ID
  dashboard/page.tsx       # (P1) ward counts
  api/
    complaints/route.ts            # POST create (with dedup), GET list
    complaints/[id]/route.ts       # GET status
    complaints/[id]/followup/route.ts  # POST yes/no → resolve/escalate
    classify/route.ts              # POST text → category + follow-up question
    health/route.ts                # GET → { ok, aiMode: "llm" | "basic" }
components/                # MicButton, MapPicker (client-only), ComplaintCard, AiModeBadge
lib/
  db/                      # better-sqlite3 connection, schema, seed
  classifier/              # rule-based Hindi keyword classifier (no key)
  llm/                     # provider adapter; returns null when no key
  router/                  # CityAdapter interface + ranchi adapter
  dedup/                   # haversine + merge logic
  speech/                  # client hooks: useSpeechRecognition, speak()
  i18n/hi.ts               # all Hindi UI strings and prompts
  ids.ts                   # RNC-YYYY-NNNN generator
data/seed/ranchi.json      # wards, zones (with approximate centroids), departments, channels
```

## Commands

```bash
npm install
npm run dev              # http://localhost:3000
npm run build && npm start
npm run lint
docker compose up --build   # the judges' command; test this often
```

## Conventions

- **Graceful degradation everywhere.** Every external dependency (LLM, speech, geolocation, map tiles) has a fallback:
  - No LLM key → rule-based classifier, plus `AiModeBadge` showing "AI key not set, basic mode."
  - No `SpeechRecognition` (non-Chrome browser) → text input, with a hint to use Chrome.
  - Geolocation denied → manual map pin, defaulting to Ranchi's center (23.3441, 85.3096).
- **Client-only browser APIs:** components that use `window`, `SpeechRecognition` or Leaflet need `"use client"`. Load Leaflet through `next/dynamic` with `{ ssr: false }`.
- **Hindi first:** all user-facing strings live in `lib/i18n/hi.ts`. Spoken prompts are short, simple Hindi.
- **Accessibility:** large tap targets (≥ 56px), high contrast, every action reachable by voice.
- **No fabricated official data:** RMC phone numbers and URLs come only from `data/seed/ranchi.json`. Mark unverified values `"verified": false`.
- **Server env reads** go through one `lib/env.ts` with defaults. Never `process.env.X!`.
- `better-sqlite3` is a native module. Keep it in `serverExternalPackages` in `next.config.ts`, and make sure the Dockerfile builds it on the same base image it runs on.
- Keep functions small and typed. No `any` unless commented.

## Definition of done (for every change)

- [ ] `npm run build` passes with no type errors.
- [ ] `docker compose up --build` on a **fresh clone with no `.env`** serves the app at http://localhost:3000.
- [ ] The core flow (file → ID → status) works with **no API keys**.
- [ ] No secrets in git (`git grep -i "api_key="` shows only placeholders).
- [ ] New env vars are added to `.env.example` and `lib/env.ts` with defaults.
