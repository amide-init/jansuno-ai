# JanSuno AI: Architecture

## 1. Overview

```
┌───────────────────────── Browser (Chrome recommended) ─────────────────────────┐
│  Next.js client pages                                                           │
│  ┌────────────┐   ┌──────────────────┐   ┌──────────────┐   ┌───────────────┐  │
│  │ MicButton  │──▶│ Conversation     │──▶│ MapPicker    │──▶│ ComplaintCard │  │
│  │ (Web Speech│   │ state machine    │   │ (Leaflet+OSM)│   │ + ID spoken   │  │
│  │  hi-IN)    │   │ (client)         │   └──────────────┘   └───────────────┘  │
│  └────────────┘   └────────┬─────────┘                                          │
│        ▲ speechSynthesis   │ fetch                                              │
└────────┼───────────────────┼────────────────────────────────────────────────────┘
         │                   ▼
┌────────┴──────────── Next.js server (single container, :3000) ─────────────────┐
│  app/api/classify ──▶ lib/llm (OpenAI, if key) ──▶ else lib/classifier (rules)│
│  app/api/complaints ─▶ lib/dedup ─▶ lib/router (CityAdapter: ranchi) ─▶ lib/db │
│  app/api/complaints/[id], /followup ─────────────────────────────────▶ lib/db  │
│  app/api/health ──▶ { ok, aiMode }                                             │
│                                         SQLite file (Docker volume ./data)      │
└─────────────────────────────────────────────────────────────────────────────────┘
```

Speech-to-text and text-to-speech run **in the browser**, so they cost nothing and need no key. The server never sees audio, only text.

## 2. Conversation state machine (client)

```
IDLE
 └─(tap mic / "शिकायत")─▶ LISTENING_ISSUE
     └─(transcript)─▶ CLASSIFYING ── POST /api/classify
         ├─ category unknown ─▶ ASK_CATEGORY ("बत्ती, कूड़ा या सड़क?" / "Light, garbage or road?") ─▶ CLASSIFYING
         └─ category known ─▶ ASK_FOLLOWUP (1–2 questions from classifier)
             └─▶ ASK_LOCATION (geolocation or map pin)
                 └─▶ ASK_PHOTO (optional, skip allowed)
                     └─▶ CONFIRM (read back summary; "हाँ" / "बदलें", i.e. "yes" / "change")
                         └─ POST /api/complaints ─▶ DONE (speak ID + channel)
```

Every state has a spoken prompt from `lib/i18n/hi.ts` and accepts either voice or a tap or typed fallback.

## 3. Data model (SQLite)

```sql
CREATE TABLE complaints (
  id            TEXT PRIMARY KEY,          -- RNC-2026-0042
  category      TEXT NOT NULL,             -- streetlight | garbage | road_damage
  department    TEXT NOT NULL,
  description   TEXT NOT NULL,             -- cleaned transcript
  landmark      TEXT,
  lat           REAL NOT NULL,
  lng           REAL NOT NULL,
  ward          TEXT NOT NULL,
  zone          TEXT NOT NULL,
  channel       TEXT NOT NULL,             -- JSON: {type, label, target, script}
  status        TEXT NOT NULL DEFAULT 'routed',
                -- submitted|routed|follow_up_pending|escalated|resolved
  report_count  INTEGER NOT NULL DEFAULT 1,
  priority      INTEGER NOT NULL DEFAULT 1,
  photo         TEXT,                      -- data URL or file path (optional)
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE reports (                     -- each citizen report (merged or not)
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id  TEXT NOT NULL REFERENCES complaints(id),
  transcript    TEXT NOT NULL,
  phone         TEXT,                      -- optional, for follow-up
  consent       INTEGER NOT NULL,          -- DPDP consent flag
  created_at    TEXT NOT NULL
);

CREATE TABLE events (                      -- audit trail / status history
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id  TEXT NOT NULL REFERENCES complaints(id),
  type          TEXT NOT NULL,             -- created|merged|followup_yes|followup_no|escalated|resolved
  note          TEXT,
  created_at    TEXT NOT NULL
);
```

Wards, zones, departments and channels are **static seed data** in `data/seed/ranchi.json`. They are loaded into memory rather than kept in tables.

## 4. Classification

`POST /api/classify  { text } → { category, confidence, department, followUps[], mode }`

1. **If `OPENAI_API_KEY` is set:** `lib/llm` calls OpenAI Chat Completions in JSON mode and gets back `{category, summary, landmark, duration}`, with an 8 s timeout. On any error, fall through to step 2. Follow-up questions are always the canned ones, so both modes behave the same.
2. **Rule-based fallback** (`lib/classifier`):
   - Normalize the text: lowercase, strip punctuation, map Hinglish (`light`, `kachra`, `gaddha`).
   - Score each category with a keyword list. The highest score wins, and below the threshold the result is `unknown`.
   - Follow-up questions are canned per category.
3. `mode` is `"llm"` or `"basic"`, and the UI shows it in `AiModeBadge`.

## 5. City adapter (smart routing)

```ts
interface CityAdapter {
  city: string;                                   // "ranchi"
  resolveArea(lat: number, lng: number): { ward: string; zone: string };
  route(c: { category: Category; ward: string; zone: string; description: string; id: string }):
    { department: string; channel: Channel; escalation: Channel };
}

type Channel = {
  type: "portal" | "whatsapp" | "tollfree" | "zonal_officer";
  label: string;           // Hindi label
  target: string;          // URL / number from seed
  script?: string;         // pre-filled message or what to say on the call
  verified: boolean;       // false until checked against official RMC sources
};
```

- **`resolveArea`:** picks the nearest ward centroid from the seed (good enough for the MVP). It can be replaced later with point-in-polygon on real ward GeoJSON.
- **Ranchi `route`:** category to department. Channel priority is WhatsApp (pre-filled `wa.me` text), then the portal, then the toll-free line. Escalation goes to the zonal officer for that zone, and then to the helpline.

New cities mean adding `lib/router/<city>.ts` and `data/seed/<city>.json`.

## 6. Duplicate merging

When `POST /api/complaints` is called:
1. Find open complaints (`status NOT IN ('resolved')`) with the **same category**.
2. Compute the haversine distance from the new pin. If the nearest is **≤ 100 m**, it's a merge:
   - insert a `reports` row linked to the existing complaint,
   - `report_count += 1`, `priority = min(5, 1 + floor(report_count / 3))`,
   - add an event `merged`,
   - return the existing ID with `merged: true`, and the citizen hears "यह समस्या पहले से दर्ज है, आप 12वें व्यक्ति हैं" ("This problem is already registered, you are the 12th person").
3. Otherwise, create a new complaint with a fresh ID.

## 7. Follow-up and escalation

- In production this would be a scheduled job, an IVR call or WhatsApp after N days.
- **MVP:** a "+3 दिन (simulate)" button on the status page sets `follow_up_pending`, and JanSuno asks "क्या यह ठीक हुआ?" ("Has this been fixed?").
- `POST /api/complaints/[id]/followup { fixed: boolean }`:
  - `true`: status becomes `resolved`, with event `followup_yes`.
  - `false`: status becomes `escalated`, with events `followup_no` and `escalated`, and the response includes the escalation channel (zonal officer or helpline) plus a reminder script.
- The ward-level count is `GET /api/complaints?ward=12`, aggregated by status.

## 8. API summary

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/health` | `{ ok: true, aiMode }` |
| POST | `/api/classify` | Text to category and follow-ups |
| POST | `/api/complaints` | Create, or merge into an existing complaint; returns `{ id, merged, channel, ward, zone }` |
| GET | `/api/complaints` | List, filterable by `ward` and `status` (for the dashboard) |
| GET | `/api/complaints/[id]` | Status, history and a Hindi status sentence |
| POST | `/api/complaints/[id]/followup` | `{ fixed }`, which resolves or escalates |

## 9. Configuration

All reads go through `lib/env.ts`, and every value has a default:

| Var | Default | Notes |
|---|---|---|
| `OPENAI_API_KEY` | *(empty)* | Empty or placeholder means basic mode |
| `DATABASE_PATH` | `./data/jansuno.db` | Created automatically |
| `CITY` | `ranchi` | Selects the adapter |

## 10. Deployment (Docker)

- Multi-stage `Dockerfile`: `deps` → `build` (`next build`, standalone) → `runner` (`node server.js`).
- `better-sqlite3` is compiled in the build stage on the **same base image** as the runner.
- `docker-compose.yml` has one service, `web`, with `ports: ["3000:3000"]`, an `env_file` marked optional (`required: false`), and a named volume `jansuno-data` mounted at `/app/data`, so SQLite survives restarts without host-permission issues.
- The DB schema and seed are applied lazily on the first request, so there's no separate migration step.
