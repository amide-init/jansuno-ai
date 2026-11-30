# 🎙️ JanSuno AI

**Your voice. Your complaint. Your city.**

JanSuno is a Hindi voice-first civic grievance copilot. A citizen speaks a complaint in their own language. JanSuno understands it, asks short follow-up questions, takes a map pin, routes the complaint to the right municipal department and channel, and gives back a complaint ID. Then it **owns the follow-up**.

> Track: **Civic Services** · Scaler × Wispr Flow "India Runs on Voice" hackathon
> MVP city: **Ranchi** (RMC) · Language: **Hindi**

---

## ▶️ Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000**. Use **Chrome** for Hindi voice input.

- No API keys are needed. Without a key, JanSuno runs in **basic mode** with rule-based Hindi understanding.
- No `.env` file is needed. To enable AI mode, copy `.env.example` to `.env` and set `OPENAI_API_KEY`.

### Local dev
```bash
npm install
npm run dev
```

## ✨ What it does

| Feature | Description |
|---|---|
| 🎤 **Speak, don't type** | Hindi speech-to-text and spoken replies, in the browser |
| 🧭 **Smart routing** | Category and department, with the ward and zone from the map pin. Per-city adapters hand off to RMC's existing channels (Smart Ranchi portal, WhatsApp, toll-free) |
| 🆔 **Complaint ID** | e.g. `RNC-2026-0042`, spoken back |
| 🔁 **Duplicate merging** | Reports of the same issue within 100 m become one priority issue |
| 📞 **Follow-up and escalation** | "क्या ठीक हुआ?" ("Has it been fixed?") If not, it escalates to the zonal officer or helpline |
| 📊 **Status by voice** | "मेरी शिकायत का क्या हुआ?" ("What happened to my complaint?") |
| 🔒 **Consent-first** | Mic and location consent in line with the DPDP Act. No raw audio is stored |

Demo complaint types: **streetlight · garbage · road damage**.

## 🎬 Demo script (2 min)
1. Tap 🎤 and say "मेरे घर के बाहर की स्ट्रीट लाइट तीन दिन से खराब है" ("The streetlight outside my house has been broken for three days").
2. Answer the follow-up, drop a pin, and skip the photo.
3. Hear the response: "आपकी शिकायत दर्ज हो गई। नंबर RNC-2026-0001" ("Your complaint has been registered. Number RNC-2026-0001").
4. File the same issue nearby. JanSuno replies "यह पहले से दर्ज है, आप दूसरे व्यक्ति हैं" ("This is already registered, you are the second person").
5. Go to Status, speak the ID, and hear the status.
6. Press "+3 दिन", answer "नहीं" ("no"), and the complaint escalates to the zonal officer.

## 🏗️ Tech
Next.js 15 · TypeScript · Tailwind · SQLite (better-sqlite3) · Web Speech API · Leaflet + OpenStreetMap · Docker.
Optional OpenAI (`OPENAI_API_KEY`) for smarter understanding, with a rule-based Hindi fallback.

See [`PRD.md`](PRD.md) and [`ARCHITECTURE.md`](ARCHITECTURE.md).

## 🗣️ Built with voice
Voice is the product's primary interface. We wrote our spec, prompts and docs by voice using **Wispr Flow**.

## 🛣️ Next
More languages and cities, real IVR and WhatsApp follow-ups, a Firebase backend, and direct municipal integrations through partnerships.

---
*RMC channel details in `data/seed/ranchi.json` are for demonstration and should be verified against official sources.*
