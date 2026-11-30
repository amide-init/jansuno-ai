# AGENTS.md: Instructions for AI coding agents

This file is the single source of truth for any AI coding tool working on this repo, such as Claude Code, Cursor or Codex. `CLAUDE.md` points here.

## Project

**JanSuno AI** is a Hindi voice-first civic grievance agent for Ranchi, built on Firebase and LangGraph. A citizen speaks a complaint, the agent categorizes it, asks follow-ups, takes a map pin, routes it to the right RMC department and channel, issues a complaint ID, and later handles status checks, follow-up and escalation by voice.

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
| Frontend | `client/`: **Next.js 15** (App Router) + **TypeScript (strict)** + **Tailwind CSS**. UI only |
| Backend | `functions/`: **Firebase Cloud Functions** (v2, `asia-south1`) running an Express app `api` |
| Agent | **LangGraph.js** `StateGraph` in `functions/src/agent/`. Turn-based, with state in Firestore `sessions/{threadId}` |
| DB | **Firestore** (emulator locally, project `demo-jansuno`) |
| AI (optional) | **OpenAI only**, via `@langchain/openai`. Model `OPENAI_MODEL`, default `gpt-6-luna`. No key means the rule-based nodes |
| Speech | Browser **Web Speech API**: `SpeechRecognition` (`hi-IN`) + `speechSynthesis` |
| Map | Leaflet + OpenStreetMap tiles (no key) |
| Local run | `docker compose`: `firebase` (emulators: functions, firestore, UI) + `web` (Next.js standalone) |

## Folder layout

```
client/
  app/page.tsx                 # Home: village illustration, mic, picture category buttons
  app/complaint/page.tsx       # Thin voice client over POST /api/agent
  app/status/page.tsx          # Status by voice + simulated follow-up
  app/dashboard/page.tsx       # Ward counts
  app/login/page.tsx · app/my/page.tsx  # OTP login (demo OTP shown) · my complaints + follow-up
  app/api/[...path]/route.ts   # Proxy → FIREBASE_API_URL (the `api` function)
  components/                  # Illustrations (Sohrai-style SVG), MicButton, VoiceInput, MapPicker, ChannelList, ConsentModal, AiModeBadge
  lib/speech/ · lib/i18n/hi.ts · lib/types.ts
functions/
  src/index.ts                 # onRequest → Express app
  src/app.ts                   # API routes (/health, /agent, /complaints…)
  src/agent/graph.ts           # LangGraph nodes and edges
  src/agent/session.ts         # Firestore-backed agent memory
  src/llm.ts                   # ChatOpenAI factory + structured output helpers (null without key)
  src/complaints.ts            # Firestore service: create-or-merge, follow-up, status sentence
  src/auth.ts                  # phone + OTP login (Auth emulator), signed session tokens, anonymity
  src/domain/                  # classifier, router + ranchi adapter, dedup, ids, geo, i18n, types
  src/data/ranchi.json         # demo wards/zones/departments/channels (verified:false)
docker/firebase.Dockerfile · docker/firebase-entrypoint.sh
firebase.json · .firebaserc · firestore.rules · firestore.indexes.json · docker-compose.yml
```

> `functions/src/domain/types.ts` and `client/lib/types.ts` are intentionally duplicated (separate packages). Keep them in sync.

## Commands

```bash
docker compose up --build            # the judges' command; test this often
docker compose down -v               # wipe Firestore data for a clean demo
cd functions && npm run build        # tsc
cd client && npm run dev             # needs emulators running on :5001
```

## Conventions

- **Graceful degradation everywhere:**
  - No OpenAI key → rule-based agent nodes, plus `AiModeBadge` showing "AI key not set."
  - LLM error or timeout → the node falls back to rules. Never return a 500 because of the LLM.
  - Backend not ready → the client proxy returns 503 `backend starting` and the UI offers a retry.
  - No `SpeechRecognition` → text input. Geolocation denied → manual map pin.
- **Agent changes:** add a node, wire its edges in `graph.ts`, push a `trace` entry, and keep `ask_*` nodes as the only ones that end a turn.
- **Firestore transactions:** do all reads before any writes.
- **Client-only browser APIs** need `"use client"`. Leaflet loads through `next/dynamic` with `{ ssr: false }`.
- **Hindi first, picture first:** Hindi strings live in `client/lib/i18n/hi.ts` (UI) and `functions/src/domain/i18n.ts` (spoken agent replies). Every choice has an illustration. Tap targets are ≥ 56px.
- **No fabricated official data:** RMC contacts come only from `functions/src/data/ranchi.json`, marked `verified: false`.
- **Env reads** go through `functions/src/env.ts` with defaults. Never `process.env.X!`.

## Definition of done (for every change)

- [ ] `npm run build` passes in both `client/` and `functions/`.
- [ ] `docker compose up --build` on a **fresh clone with no `.env`** serves the app at http://localhost:3000.
- [ ] The core flow (file → ID → status) works with **no API keys**.
- [ ] No secrets in git (`git grep -i "api_key="` shows only placeholders).
- [ ] New env vars are added to `.env.example` and `functions/src/env.ts` with defaults.
