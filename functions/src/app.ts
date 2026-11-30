// HTTP API served by the `api` Cloud Function. Same contract the web app uses.
import express, { type NextFunction, type Request, type Response } from "express";
import { runTurn } from "./agent/session";
import { citizenFrom, maskPhone, normalizeIndianPhone, startOtp, verifyOtp } from "./auth";
import type { AgentInput } from "./agent/graph";
import {
  askFollowUp, createOrMerge, getComplaint, getEvents, listComplaints, listForCitizen, recordFollowUp, resolveId, statusSentence, wardSummary,
} from "./complaints";
import { isValidLatLng } from "./domain/geo";
import { getAdapter } from "./domain/router";
import { CATEGORIES, type Category } from "./domain/types";
import { getAiMode, getEnv } from "./env";

export const app = express();
app.disable("x-powered-by");
// Firebase Hosting forwards "/api/health" unchanged; the emulator URL has no prefix.
app.use((req, _res, next) => {
  if (req.url === "/api" || req.url.startsWith("/api/")) req.url = req.url.slice(4) || "/";
  next();
});
app.use(express.json({ limit: "2mb" }));

const MAX_PHOTO_CHARS = 900_000; // stays under Firestore's 1 MB doc limit
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const validPhoto = (p: string) => p.startsWith("data:image/") && p.length <= MAX_PHOTO_CHARS;

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
const wrap = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req, res)).catch(next);

app.get("/health", (_req, res) => {
  const a = getAdapter();
  res.json({ ok: true, backend: "firebase", aiMode: getAiMode(), model: getAiMode() === "llm" ? getEnv().openaiModel : null, city: a.city, cityName: a.cityName, center: a.center });
});

app.get("/area", (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isValidLatLng(lat, lng)) return void res.status(400).json({ error: "invalid lat/lng" });
  res.json(getAdapter().resolveArea(lat, lng));
});

function parseInput(raw: unknown): AgentInput | null {
  const b = (raw ?? {}) as Record<string, unknown>;
  switch (b.type) {
    case "start": return { type: "start" };
    case "text": {
      const text = str(b.text, 1000);
      return text ? { type: "text", text } : null;
    }
    case "category": return CATEGORIES.includes(b.category as Category) ? { type: "category", category: b.category as Category } : null;
    case "location": return isValidLatLng(b.lat, b.lng) ? { type: "location", lat: b.lat as number, lng: b.lng as number } : null;
    case "photo": {
      const photo = str(b.photo, MAX_PHOTO_CHARS + 1);
      if (photo && !validPhoto(photo)) return null;
      return { type: "photo", photo: photo || null };
    }
    default: return null;
  }
}

app.post("/agent", wrap(async (req, res) => {
  const input = parseInput(req.body?.input);
  if (!input) return res.status(400).json({ error: "invalid input" });
  const citizen = await citizenFrom(req);
  const citizenId = citizen && req.body?.anonymous !== true ? citizen.uid : null;
  res.json(await runTurn(typeof req.body?.threadId === "string" ? req.body.threadId : undefined, input, citizenId));
}));

/* ── Citizen login (phone + OTP) ── */
app.post("/auth/otp", wrap(async (req, res) => {
  const phone = normalizeIndianPhone(str(req.body?.phone, 30));
  if (!phone) return res.status(400).json({ error: "invalid_phone" });
  const r = await startOtp(phone);
  res.json({ phone: maskPhone(phone), ...r, sms: r.demoOtp ? "SMS key not set — demo OTP" : "sent" });
}));

app.post("/auth/verify", wrap(async (req, res) => {
  const phone = normalizeIndianPhone(str(req.body?.phone, 30));
  const otp = str(req.body?.otp, 10).replace(/\D/g, "");
  if (!phone || otp.length !== 6) return res.status(400).json({ error: "invalid_input" });
  const r = await verifyOtp(phone, otp);
  if (!r.ok) return res.status(401).json({ error: r.reason });
  res.json({ token: r.token, user: { uid: r.citizen.uid, phone: maskPhone(r.citizen.phone) } });
}));

app.get("/me", wrap(async (req, res) => {
  const c = await citizenFrom(req);
  if (!c) return res.status(401).json({ error: "not_logged_in" });
  res.json({ uid: c.uid, phone: maskPhone(c.phone) });
}));

app.get("/me/complaints", wrap(async (req, res) => {
  const c = await citizenFrom(req);
  if (!c) return res.status(401).json({ error: "not_logged_in" });
  const complaints = await listForCitizen(c.uid);
  res.json({ complaints: complaints.map((x) => ({ ...x, sentence: statusSentence(x) })) });
}));

app.post("/complaints", wrap(async (req, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const category = b.category as Category;
  if (!CATEGORIES.includes(category)) return res.status(400).json({ error: "invalid category" });
  if (!isValidLatLng(b.lat, b.lng)) return res.status(400).json({ error: "invalid location" });
  if (b.consent !== true) return res.status(400).json({ error: "consent is required" });
  const transcript = str(b.transcript, 2000);
  const description = str(b.description, 2000) || transcript;
  if (!description) return res.status(400).json({ error: "description is required" });
  const photo = str(b.photo, MAX_PHOTO_CHARS + 1);
  if (photo && !validPhoto(photo)) return res.status(400).json({ error: "invalid photo" });

  const result = await createOrMerge({
    category, transcript: transcript || description, description,
    landmark: str(b.landmark, 200) || undefined, lat: b.lat as number, lng: b.lng as number,
    photo: photo || undefined, phone: str(b.phone, 20) || undefined, consent: true,
    citizenId: b.anonymous === true ? null : (await citizenFrom(req))?.uid ?? null,
  });
  res.status(result.merged ? 200 : 201).json({ ...result, sentence: statusSentence(result.complaint) });
}));

app.get("/complaints", wrap(async (req, res) => {
  const all = await listComplaints();
  const ward = str(req.query.ward, 20);
  const status = str(req.query.status, 30);
  const complaints = all.filter((c) => (!ward || c.ward === ward) && (!status || c.status === status));
  res.json({ complaints, wards: wardSummary(all) });
}));

app.get("/complaints/:id", wrap(async (req, res) => {
  const id = resolveId(String(req.params.id));
  const complaint = id ? await getComplaint(id) : null;
  if (!complaint) return res.status(404).json({ error: "not found", id });
  res.json({ complaint, events: await getEvents(complaint.id), sentence: statusSentence(complaint) });
}));

app.post("/complaints/:id/followup", wrap(async (req, res) => {
  const id = resolveId(String(req.params.id));
  if (!id) return res.status(404).json({ error: "not found" });
  const b = (req.body ?? {}) as { simulate?: unknown; fixed?: unknown };
  let complaint;
  if (b.simulate === true) complaint = await askFollowUp(id);
  else if (typeof b.fixed === "boolean") complaint = await recordFollowUp(id, b.fixed);
  else return res.status(400).json({ error: "send { simulate: true } or { fixed: boolean }" });
  if (!complaint) return res.status(404).json({ error: "not found" });
  res.json({ complaint, events: await getEvents(complaint.id), sentence: statusSentence(complaint) });
}));

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[api]", err);
  res.status(500).json({ error: "internal error" });
});
