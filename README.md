# 🎙️ JanSuno AI: जनसुनो

**Your voice. Your complaint. Your city.**

JanSuno is a Hindi voice-first civic grievance agent. A citizen speaks a complaint in their own language. A **LangGraph agent** running on **Firebase Cloud Functions** understands it, asks short follow-up questions, takes a map pin, detects duplicates, routes the complaint to the right municipal department and channel, and gives back a complaint ID. Then it **owns the follow-up**.

> 🌐 **Live demo:** https://jansuno-ai.web.app (Chrome recommended for Hindi voice)  
> Track: **Civic Services** · Scaler × Wispr Flow "India Runs on Voice" hackathon
> MVP city: **Ranchi** (RMC) · Language: **Hindi** · UI: picture-first, Sohrai/Khovar folk-art inspired

---

## ▶️ Run it (one command, only Docker needed)

```bash
git clone https://github.com/amide-init/jansuno-ai.git
cd jansuno-ai
docker compose up --build
```

Open **http://localhost:3000**. That's the JanSuno app and the only port published. Use **Chrome** for Hindi voice.

> Dev tip: to browse Firestore in the Firebase Emulator UI, uncomment the `ports` block of the `firebase` service in `docker-compose.yml`, then open http://localhost:4000.

- **No API keys and no Firebase account are needed.** The backend runs in the Firebase Emulator Suite with project `demo-jansuno`, fully offline.
- **No `.env` needed.** Without an OpenAI key, the agent runs in **basic mode** with rule-based Hindi understanding. The UI shows "AI key not set."
- **Optional AI mode:** `cp .env.example .env`, set `OPENAI_API_KEY`, then run `docker compose up -d`. The agent's understanding and question phrasing switch to `gpt-6-luna`.
- The first start takes about 30 s while the emulators boot. The web app waits for the backend to be healthy.

**Troubleshooting**
- *Port 3000 already in use:* stop the other app, or change the left side of `"3000:3000"`.
- *Fresh demo data:* `docker compose down -v` wipes Firestore. Data otherwise survives restarts.
- *Mic doesn't work:* use Chrome or Edge on `localhost` and allow microphone access. Without speech support, a text box appears instead.

## 🧱 Architecture

```
client/  (Next.js, :3000)                functions/  (Firebase Cloud Functions, :5001)
 voice UI · map · status · dashboard      Express API  ─▶  LangGraph agent
 login (OTP) · my complaints                 │ /auth · /me  (Firebase Auth emulator)
 Web Speech API (hi-IN) STT + TTS            │               ├─ understand  (gpt-6-luna | Hindi rules)
 /api/* ── proxy ───────────────────────────▶│               ├─ ask_followup / ask_location / ask_photo
                                             │               ├─ resolve_area · check_duplicate
                                             │               └─ file_complaint · status_lookup
                                             └─▶ Firestore: complaints · reports · events · sessions · photos
```

See [`ARCHITECTURE.md`](ARCHITECTURE.md) for the full design.

## ✨ What it does

| Feature | Description |
|---|---|
| 🎤 **Speak, don't type** | Hindi speech-to-text and spoken replies in the browser. Picture buttons for people who can't read much |
| 🧠 **LangGraph agent** | A stateful conversation graph on Cloud Functions. Memory per thread lives in Firestore. The "Agent steps" panel shows every node |
| 🧭 **Smart routing** | Category and department, with the ward and zone from the map pin. A per-city adapter hands off to RMC channels (WhatsApp, Smart Ranchi portal, toll-free) |
| 🔁 **Duplicate merging** | Warns *before* filing if the same issue is already reported within 100 m, then merges it and raises its priority |
| 📞 **Follow-up and escalation** | "क्या ठीक हुआ?" ("Has it been fixed?") If not, it escalates to the zonal officer or helpline with a reminder |
| 📊 **Status by voice and a ward dashboard** | "मेरी शिकायत 1 का क्या हुआ?" ("What happened to my complaint 1?"), plus public ward-level counts |
| 📱 **Login or anonymous** | Phone + OTP login (Firebase Auth emulator) to track *your* complaints in “मेरी शिकायतें” and answer follow-ups. Or file **anonymously**: no number is linked, track by complaint ID. With no SMS key, the OTP is shown on screen (“SMS key not set”) |
| 🔒 **Consent-first** | Mic and location consent in line with the DPDP Act 2023. JanSuno stores no audio; the browser's speech service does the speech-to-text |

Demo complaint types: **streetlight · garbage · road damage**.

## 🎬 Demo script (2 min)
1. Tap 🎤, choose **गुमनाम** (anonymous) or log in on the consent screen, and say "मेरे घर के बाहर की लाइट 3 दिन से खराब है" ("The light outside my house has been broken for 3 days"). The agent already knows the category and the duration, so it asks only for a landmark.
2. Say the landmark, tap the map, skip the photo, and say "हाँ" ("yes"). JanSuno says "आपकी शिकायत दर्ज हो गई… RNC-2026-0001" ("Your complaint has been registered… RNC-2026-0001").
3. File the same issue about 50 m away. The agent warns "यह समस्या यहाँ पहले से दर्ज है" ("This problem is already registered here") and merges it, so you become the 2nd reporter.
4. Say "मेरी शिकायत 1 का क्या हुआ" ("What happened to my complaint 1"). The agent answers the status by voice.
5. On Status, press "+3 दिन" and answer "नहीं" ("no"). The complaint escalates to the zonal officer.
6. Open the Dashboard to see ward-level counts update live.
7. Tap **लॉगिन** (login), enter any 10-digit mobile number, and type the demo OTP shown on screen. File a complaint "मेरे नंबर से" ("with my number"). It appears in **मेरी शिकायतें** (My complaints), where you can answer "ठीक हुआ?" ("Is it fixed?"). Anonymous complaints never appear there.

## 🗂️ Repo layout
```
client/       Next.js 15 + TypeScript + Tailwind (UI only)
functions/    Firebase Cloud Functions: Express API, LangGraph agent, Firestore services
docker/       Firebase emulator image + entrypoint
firebase.json · firestore.rules · docker-compose.yml
```

### Dev without Docker
```bash
cd functions && npm install && npm run build
firebase emulators:start --project demo-jansuno     # needs Java 21
cd client && npm install && npm run dev            # http://localhost:3000
```

### Deploy to Firebase (how the live demo runs)
The live demo shares a Firebase project with other apps, so everything is isolated: its own functions codebase (`jansuno`), a named Firestore database (`jansuno`) and its own Hosting site. The production config is `firebase.prod.json`. `firebase.json` stays emulator-only for Docker.
```bash
# functions/.env.<projectId>  (not committed)
#   FIRESTORE_DATABASE=jansuno
#   AUTH_BACKEND=firestore        # login users live in our DB, not the project's Auth
firebase firestore:databases:create jansuno --location asia-south1 --project <project>
firebase hosting:sites:create <site> --project <project>
cd functions && npm run build && cd ../client && npm run build:static && cd ..
firebase deploy --config firebase.prod.json --project <project> --only functions:jansuno,firestore,hosting
```
The web app is a static export served by Hosting, and `/api/**` is rewritten to the `api` function. The live demo has no SMS key, so the OTP is shown on screen.

## 🗣️ Built with voice
Voice is the product's primary interface. We wrote our spec, prompts and docs by voice using **Wispr Flow**.

## 🛣️ Next
More languages (Santhali, Nagpuri, Bhojpuri), more cities through new adapters, real IVR and WhatsApp follow-ups, and direct municipal integrations through partnerships.

---
*Ward and zone data and RMC channel details in `functions/src/data/ranchi.json` are illustrative and must be verified against official sources.*
