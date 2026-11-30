# JanSuno AI: Architecture

## 1. Overview

```
docker compose up
 ├─ web       client/ (Next.js standalone)                         :3000
 │    Browser: Web Speech API (hi-IN) STT + TTS · Leaflet/OSM map
 │    Pages: / · /complaint · /status · /dashboard
 │    client/app/api/[...path]/route.ts ── proxy ──┐
 │                                                  ▼
 └─ firebase  docker/ (Firebase Emulator Suite, project demo-jansuno)
      Functions  :5001  exports.api = Express
                         POST /agent ─▶ LangGraph agent
                         /complaints · /area · /health
      Firestore  :8080  complaints · reports · events · counters · photos · sessions
      Emulator UI :4000  (internal; publish it only for dev)
```

- Speech is handled **in the browser**. In Chrome, recognition uses Google's speech service. The backend receives only text.
- The project ID `demo-jansuno` runs Firebase in offline demo mode, so no account or credentials are needed.
- The client calls only `/api/*` on its own origin. The proxy forwards to `FIREBASE_API_URL`.

## 2. LangGraph agent (`functions/src/agent/graph.ts`)

It's **turn-based**. Each `POST /agent` loads `sessions/{threadId}` from Firestore, adds the citizen's input, runs the graph until the next question (`ask_*` → END), and saves the state. Nothing depends on in-memory checkpoints, which suits serverless.

```
START ─route_turn─┬─ greet
                  ├─ understand ──┬─ status_lookup
                  │               ├─ ask_category ⟲ take_category
                  │               └─ plan_followups ─┬─ ask_followup ⟲ take_answer
                  │                                  └─ ask_location
                  ├─ resolve_area → check_duplicate → ask_photo
                  ├─ take_photo → ask_confirm
                  ├─ file_complaint      (on "हाँ" / "yes")
                  ├─ restart             (on "नहीं" / "no")
                  └─ reask               (input doesn't fit the current step)
```

| Node | No key (basic) | With `OPENAI_API_KEY` |
|---|---|---|
| `understand` | `classifyText` and `extractDuration` keyword rules, plus status-word and ID detection | `gpt-6-luna` structured output (zod): intent, category, duration, landmark, summary |
| `ask_followup` | Canned Hindi questions (`followUpsFor`) | The LLM rephrases the question warmly, using the context |
| All others | Deterministic tools: `resolveArea`, `findDuplicate`, `createOrMerge`, `getComplaint` | Same |

Every LLM call has an 8 s timeout and a catch, and any failure falls back to rules. The response includes `trace[]`, which the UI shows as "🧠 Agent steps."

```json
POST /agent { "threadId": "…", "input": { "type": "text", "text": "लाइट खराब है" } }
→ { "threadId", "reply", "expect": "text|category|location|photo|yesno|done",
    "mode": "basic|llm", "trace": [], "summary": { "category", "department", "area", "duplicate" },
    "complaint": null, "merged": false }
```
Input types: `start` · `text` · `category` · `location {lat,lng}` · `photo {photo|null}`.

## 3. Firestore data model

| Path | Contents |
|---|---|
| `complaints/{RNC-2026-0001}` | category, department, description, landmark, lat, lng, ward/zone (+ names), channels[], escalation[], status, reportCount, priority, hasPhoto, timestamps |
| `complaints/{id}/reports/*` | Each citizen report: transcript, optional phone, consent |
| `complaints/{id}/events/*` | created · merged · followup_asked · followup_yes/no · escalated · resolved |
| `counters/{RNC-2026}` | `{ seq }`, incremented in a transaction to produce IDs |
| `photos/{id}` | `{ dataUrl }`, kept separate to stay under the 1 MB document limit |
| `sessions/{threadId}` | Agent state with a 2 h TTL |

`firestore.rules` denies all client access. Only the Admin SDK in Functions reads and writes.

## 4. Duplicate merging
1. Query `category == X` with `lat` within ±0.002° (index in `firestore.indexes.json`).
2. In code, drop resolved complaints and anything outside the lng box, then take the nearest within a **100 m** haversine distance (`domain/dedup.ts`).
3. The agent checks **before** confirming, to warn the citizen. `createOrMerge` re-checks **inside a transaction**. A match increments `reportCount`, sets `priority = min(5, 1 + floor(count/3))` and adds a `merged` event.

## 5. City adapter (`functions/src/domain/router.ts`, `ranchi.ts`)
```ts
interface CityAdapter {
  city; cityName; idPrefix; center;
  resolveArea(lat, lng): Area;          // MVP: nearest demo-ward centroid
  departmentFor(category): string;
  route(input): { department; channels: Channel[]; escalation: Channel[] };
}
```
Ranchi hands off through WhatsApp (pre-filled `wa.me` text), the Smart Ranchi portal and the toll-free line. Escalation goes to the zonal officer, then the helpline. Contacts live in `functions/src/data/ranchi.json` with `verified: false`. A new city means a new adapter plus a seed file.

## 6. Follow-up and escalation
In production, a scheduled function or IVR/WhatsApp would check in after N days. In the MVP:
- `POST /complaints/:id/followup {simulate:true}` sets `follow_up_pending`.
- `{fixed:true}` sets `resolved`.
- `{fixed:false}` sets `escalated` and adds +1 priority.

## 7. API (`functions/src/app.ts`, served at `/demo-jansuno/asia-south1/api`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | `{ ok, backend: "firebase", aiMode, model }` |
| POST | `/agent` | One conversational turn |
| GET | `/area?lat&lng` | Ward and zone preview |
| POST | `/complaints` | Direct create or merge |
| GET | `/complaints` | List, plus `wards[]` summary |
| GET | `/complaints/:id` | Status, events and a Hindi sentence. Accepts "1", "RNC 2026 1", etc. |
| POST | `/complaints/:id/followup` | `{ simulate: true }` or `{ fixed: boolean }` |
| POST | `/auth/otp` | `{ phone }` → `{ phone (masked), demoOtp }`. `demoOtp` is set because there's no SMS gateway ("SMS key not set") |
| POST | `/auth/verify` | `{ phone, otp }` → `{ token, user }`. It creates or reuses a Firebase Auth user (emulator) by phone |
| GET | `/me` · `/me/complaints` | `Authorization: Bearer <token>`. Lists the citizen's linked complaints |

**Login and anonymity.** OTPs are hashed in `otps/{sha(phone)}` (5 min, 5 attempts). The session token is HMAC-signed with `SESSION_SECRET`; if that's empty, the secret is generated once and kept in `config/session`. `/agent` and `POST /complaints` accept `anonymous: true`. Without a token, or with `anonymous: true`, no citizen is linked. Otherwise the uid is added to the complaint's private `citizens[]` array, which is never returned by the API, and to the `reports/*` entry.

## 8. Configuration

| Var | Service | Default | Notes |
|---|---|---|---|
| `OPENAI_API_KEY` | firebase (from optional `.env`) | *(empty)* | Empty means basic mode |
| `OPENAI_MODEL` | firebase | `gpt-6-luna` | Agent model |
| `SESSION_SECRET` | firebase | *(generated, stored in Firestore)* | Signs login tokens |
| `FIREBASE_API_URL` | web | `http://firebase:5001/demo-jansuno/asia-south1/api` | Point it at a deployed function for cloud use |

## 9. Docker
- **`docker/firebase.Dockerfile`:** node 22, Java 21 and firebase-tools. The Firestore and UI emulators are downloaded at **build** time and the functions are compiled. The entrypoint writes the optional key to `functions/.env.local`.
- **Persistence:** `--import` / `--export-on-exit` to `/data/export` on the named volume `firebase-data`.
- **`client/Dockerfile`:** multi-stage Next.js standalone. `web` waits for `firebase` to be `service_healthy`, checked by curling `/api/health`.
