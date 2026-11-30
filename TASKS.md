# TASKS: Build checklist (deadline 30 Nov 2026, 11:59 pm IST)

Work top to bottom and tick items as you go. **Docker comes first. If it doesn't start, nothing else counts.**

## Phase 0: Skeleton that passes the judges' check (≈ 1 h)
- [x] `create-next-app` (TS, App Router, Tailwind, ESLint) in the repo root.
- [x] `next.config.ts`: `output: "standalone"`, `serverExternalPackages: ["better-sqlite3"]`.
- [x] `lib/env.ts` with defaults for all vars. Add `.env.example`.
- [x] `app/api/health/route.ts` returns `{ ok, aiMode }`.
- [x] Home page with the JanSuno title, mic button placeholder and `AiModeBadge`.
- [x] Multi-stage `Dockerfile` and a one-service `docker-compose.yml` on `3000:3000` with an optional env file.
- [x] ✅ `docker compose up --build` with **no `.env`** shows the home page at localhost:3000.
- [ ] `git init`, push to a **public** GitHub repo.

## Phase 1: Data and logic, no UI (≈ 1.5 h)
- [x] `data/seed/ranchi.json`: a demo subset of wards and zones with centroids, departments, channels (`verified: false` until checked).
- [x] `lib/db`: schema + lazy init + seed.
- [x] `lib/classifier`: Hindi and Hinglish keyword rules for the 3 categories, plus canned follow-ups.
- [x] `lib/router/ranchi.ts`: `resolveArea` (nearest centroid) and `route`.
- [x] `lib/dedup`: haversine + 100 m merge.
- [x] `lib/ids.ts`: `RNC-YYYY-NNNN`.
- [x] API routes: `classify`, `complaints` (POST/GET), `complaints/[id]`, `followup`.

## Phase 2: Voice flow UI (≈ 2 h)
- [x] `lib/speech`: `useSpeechRecognition` (hi-IN) and `speak()`, with feature detection.
- [x] `MicButton` with a listening animation, plus a typed fallback.
- [x] Consent modal (mic and location, DPDP).
- [x] `/complaint`: state machine per ARCHITECTURE §2.
- [x] `MapPicker` (Leaflet, `ssr: false`), defaulting to Ranchi's center.
- [x] Optional photo input.
- [x] Confirm card, then the spoken ID and hand-off channel (WhatsApp pre-filled link, portal, toll-free).

## Phase 3: Status, dedup and follow-up (≈ 1 h)
- [x] `/status`: speak or type the ID, then hear the Hindi status sentence.
- [x] Merge message: "आप Nवें व्यक्ति हैं" ("you are the Nth person").
- [x] "+3 दिन (simulate)" button, then "क्या ठीक हुआ?" ("Has it been fixed?") with yes or no, which resolves or escalates.
- [x] (P1) `/dashboard`: ward counts by status.

## Phase 4: Optional AI (only if time)
- [x] `lib/llm` OpenAI adapter. Strict JSON output, with fallback on any error.
- [x] The badge switches to "AI mode" when a key is set.

## Phase 4b: Firebase + LangGraph
- [x] Firebase config, emulator setup and rules (`firebase.json`, `.firebaserc` → `demo-jansuno`).
- [x] Move domain logic into `functions/` and add the Firestore complaint service (transactions for IDs and merge).
- [x] LangGraph agent with Firestore session memory and optional `gpt-6-luna`.
- [x] Express API on Cloud Functions, with the client proxying `/api/*`.
- [x] `docker compose`: firebase emulators + web, healthcheck, persistent volume.
- [x] Village-friendly UI: Sohrai-style illustrations, picture-first buttons.

## Phase 5: Ship (≈ 1 h, don't skip)
- [ ] README: screenshots or GIF, one-command run, demo script, Wispr Flow note.
- [x] **Fresh-clone test:** `git clone` into a temp dir, then `docker compose up --build` with no `.env`, then click through file → ID → status.
- [ ] `git grep -iE "(api_key|secret)\s*=\s*\S"` shows placeholders only.
- [ ] Repo is public, then submit before 11:59 pm IST. **Only one submission is allowed.**
