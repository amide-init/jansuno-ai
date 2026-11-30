# JanSuno AI: Product Requirements Document

> **Your voice. Your complaint. Your city.**
> Track: Civic Services · Scaler × Wispr Flow "India Runs on Voice" hackathon (Round 2)
> Status: MVP prototype · Submission deadline: **30 Nov 2026, 11:59 pm IST**

---

## 1. Problem

Suppose the streetlight outside a citizen's house is broken. They want to report it, but:

- they don't know **which department** handles it,
- they don't know **where** to submit the complaint,
- they don't know **how to follow up**.

Forms, portals and English-only interfaces shut out the people who need civic services most: **elderly, rural and low-literacy citizens**. Complaints are hard to track, and citizens rarely hear back.

## 2. Solution

JanSuno is a **multilingual, voice-first grievance copilot**, starting with **Hindi**.

1. The citizen speaks the problem in their own language.
2. JanSuno understands it and asks **short follow-up questions** by voice.
3. It captures the location with a **map pin**, plus an optional **photo**.
4. It prepares a **structured report** with the category, responsible department, ward and zone, and the hand-off channel, and assigns a **unique complaint ID**.
5. JanSuno **owns the follow-up**: it checks back, escalates, and answers status questions by voice.

## 3. Target users

| User | Need |
|---|---|
| **Elderly citizen** | Speak instead of typing. Large buttons. Spoken replies. |
| **Rural or low-literacy citizen** | Hindi only, no forms, no app navigation. |
| **Busy urban citizen** | Report in under 60 seconds and get a trackable ID. |
| **Municipal staff (RMC)** *(secondary)* | Clean, categorized, deduplicated complaints routed by ward. |

## 4. Goals and success metrics

| Goal | Metric (MVP target) |
|---|---|
| Fast filing | Spoken complaint to complaint ID in **under 60 seconds** |
| Accessibility | The complete flow works by voice alone, with no typing required |
| Correct routing | At least 90% of demo complaints get the correct category and department |
| Less noise | Duplicate reports within 100 m are merged into one issue |
| Closed loop | Every complaint gets a follow-up prompt and an escalation path |

## 5. MVP scope (what we demo)

**City:** Ranchi (Ranchi Municipal Corporation, RMC)
**Language:** Hindi (`hi-IN`), with English UI labels as secondary
**Complaint types (3):**

| Category | Hindi keywords (examples) | Department |
|---|---|---|
| `streetlight` | बत्ती, लाइट, खंभा, अंधेरा | Electrical / Street Lighting |
| `garbage` | कूड़ा, कचरा, गंदगी, बदबू | Sanitation / Solid Waste |
| `road_damage` | गड्ढा, सड़क टूटी, रास्ता खराब | Engineering / Roads |

### Must-have features (P0)

1. **Voice complaint filing.** Tap the mic and speak in Hindi. Speech becomes text, the complaint is categorized, and JanSuno asks 1–2 follow-up questions (for example "कितने दिनों से है?" for "how many days has it been?" and "कोई पहचान का स्थान?" for "any nearby landmark?").
2. **Location.** Drop a map pin or use the device's location. The ward and zone are resolved from the pin.
3. **Photo** (optional).
4. **Structured report.** Category, department, ward, zone, description, landmark and hand-off channel.
5. **Complaint ID.** A format like `RNC-2026-0042`, spoken back to the citizen.
6. **Status by voice.** Ask "मेरी शिकायत का क्या हुआ?" ("what happened to my complaint?") with the ID, and JanSuno speaks the status.
7. **Duplicate merging.** A report with the same category within 100 m of an open complaint is merged into it, raising its priority and its "N citizens reported" count.
8. **Follow-up and escalation** (simulated in the demo). A "simulate 3 days later" control triggers "क्या यह ठीक हुआ?" ("has this been fixed?"). If the answer is no, the complaint escalates to the zonal officer or helpline and the ward-level count updates.
9. **Runs without API keys.** Rule-based Hindi classification is the fallback. A badge shows "AI key not set, basic mode."

### Nice-to-have (P1)

- Ward dashboard: open, escalated and resolved counts per ward.
- LLM-powered understanding when a key is set: free-form Hindi and Hinglish, better follow-up questions.
- Pre-filled share text for RMC's WhatsApp channel.

### Out of scope (MVP)

- Real submission into government systems. We prepare the hand-off, and the citizen or a volunteer sends it.
- Real phone calls or IVR. Follow-up is simulated in the app.
- Authentication and accounts. A complaint ID plus phone number is enough.
- Languages other than Hindi, and cities other than Ranchi.

## 6. User flows

### 6.1 File a complaint
```
Home → [🎤 बोलिए] → citizen speaks
     → JanSuno: "समझ गया, स्ट्रीट लाइट की समस्या है। कितने दिनों से खराब है?"
       ("Understood, it's a streetlight problem. How many days has it been broken?")
     → citizen answers
     → "कृपया नक्शे पर जगह चुनें" ("Please choose the place on the map") → pin dropped → ward/zone resolved
     → (optional) photo
     → Confirm card (category, department, ward, channel)
     → "आपकी शिकायत दर्ज हो गई। आपका नंबर है RNC-2026-0042"
       ("Your complaint has been registered. Your number is RNC-2026-0042")
```

### 6.2 Check status
```
Home → [स्थिति जानें] ("Check status") → speak or type the ID
     → "शिकायत RNC-2026-0042: वार्ड 12 के ज़ोनल अधिकारी को भेजी गई, 12 लोगों ने रिपोर्ट किया।"
       ("Complaint RNC-2026-0042: sent to the Ward 12 zonal officer, reported by 12 people.")
```

### 6.3 Follow-up and escalation
```
[Simulate +3 days] → "क्या आपकी स्ट्रीट लाइट ठीक हुई?" ("Has your streetlight been fixed?")
  → "हाँ" ("yes") → status = resolved
  → "नहीं" ("no") → status = escalated → zonal officer / helpline → ward count updated
```

## 7. Smart routing (city adapters)

Each city has an **adapter** that decides how a complaint is handed off. This avoids depending on any government API.

**Ranchi adapter:** prepares the complaint for RMC's existing channels:
- the Smart Ranchi portal,
- the official RMC WhatsApp number (pre-filled message),
- the toll-free helpline (number shown with a script to read).

> Channel URLs and numbers live in `data/seed/ranchi.json` and **must be verified before the demo**. Do not hard-code them in the UI.

## 8. Complaint status lifecycle

```
submitted → routed → (merged) → follow_up_pending → resolved
                                                   ↘ escalated → resolved
```
Status comes from JanSuno's own records, updated through citizen confirmation and follow-up.

## 9. Responsible by design

- **Consent first:** an explicit consent prompt before using the mic or location, in line with India's **DPDP Act 2023**.
- Store the minimum: transcript text, pin, optional photo, optional phone. No raw audio is stored.
- No personal data appears on public ward counts.

## 10. Hackathon constraints (non-negotiable)

- Public GitHub repo.
- `docker compose up` starts everything, with the app on **port 3000**.
- The main screen works with **no secret keys**. Key-dependent features show "key not set."
- `.env.example` is provided, and the app runs **without** a `.env` file.
- 300+ lines of original code written during the hackathon.

## 11. Roadmap (finale and beyond)

- More languages: Bhojpuri, Santhali, Bengali, Tamil, Kannada.
- More cities through new adapters.
- Real IVR and WhatsApp follow-up calls.
- Deploy the Firebase backend (already built on Cloud Functions + Firestore) to production, with scheduled follow-up functions.
- Direct integration with municipal systems through partnerships.
- Public ward-level accountability dashboard.

## 12. Built with voice

Voice is the primary interface of the product. The team also uses **Wispr Flow** to dictate the spec, prompts and documentation.
