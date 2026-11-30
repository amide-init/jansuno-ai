// Phone-number login for citizens. Users live in Firebase Auth (emulator
// locally); OTPs and the session-signing secret live in Firestore.
//
// No SMS gateway key → "demo mode": the OTP is returned to the client and
// shown on screen ("SMS key not set"). With a gateway this is where you'd send it.
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { getAuth } from "firebase-admin/auth";
import type { Request } from "express";
import { col, db } from "./db";
import { getEnv } from "./env";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface Citizen {
  uid: string;
  phone: string; // E.164, e.g. +919876543210
}

/** Accepts "98765 43210", "+91 98765-43210", "०९८७६५४३२१०" → "+919876543210". */
export function normalizeIndianPhone(raw: string): string | null {
  const dev = "०१२३४५६७८९";
  const digits = raw.replace(/[०-९]/g, (d) => String(dev.indexOf(d))).replace(/\D/g, "");
  const ten = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits.length === 11 && digits.startsWith("0") ? digits.slice(1) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? `+91${ten}` : null;
}

export const maskPhone = (e164: string) => `${e164.slice(3, 5)}xxxxxx${e164.slice(-2)}`;

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const otpDoc = (phone: string) => db.collection("otps").doc(sha(phone));

let cachedSecret: string | null = null;
async function sessionSecret(): Promise<string> {
  if (cachedSecret) return cachedSecret;
  const fromEnv = getEnv().sessionSecret;
  if (fromEnv) return (cachedSecret = fromEnv);
  // Generated once and kept in Firestore so tokens survive restarts.
  const ref = db.collection("config").doc("session");
  cachedSecret = await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const existing = snap.data()?.secret as string | undefined;
    if (existing) return existing;
    const secret = randomBytes(32).toString("hex");
    tx.set(ref, { secret });
    return secret;
  });
  return cachedSecret;
}

export async function startOtp(phone: string): Promise<{ demoOtp: string | null; expiresInSec: number }> {
  const otp = String(randomInt(100000, 1000000));
  await otpDoc(phone).set({ hash: sha(`${phone}:${otp}`), expiresAt: Date.now() + OTP_TTL_MS, attempts: 0 });
  const smsConfigured = false; // no SMS gateway in this build
  return { demoOtp: smsConfigured ? null : otp, expiresInSec: OTP_TTL_MS / 1000 };
}

export type VerifyResult = { ok: true; token: string; citizen: Citizen } | { ok: false; reason: "expired" | "wrong" | "too_many" };

export async function verifyOtp(phone: string, otp: string): Promise<VerifyResult> {
  const ref = otpDoc(phone);
  const snap = await ref.get();
  const d = snap.data() as { hash: string; expiresAt: number; attempts: number } | undefined;
  if (!d || d.expiresAt < Date.now()) return { ok: false, reason: "expired" };
  if (d.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "too_many" };
  const a = Buffer.from(d.hash);
  const b = Buffer.from(sha(`${phone}:${otp.trim()}`));
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await ref.update({ attempts: d.attempts + 1 });
    return { ok: false, reason: "wrong" };
  }
  await ref.delete();

  let uid: string;
  if (getEnv().authBackend === "firestore") {
    uid = `p_${sha(phone).slice(0, 24)}`; // stays out of a shared project's Auth users
  } else {
    const auth = getAuth();
    uid = (await auth.getUserByPhoneNumber(phone).catch(() => auth.createUser({ phoneNumber: phone }))).uid;
  }
  await col.users().doc(uid).set({ phone, lastLoginAt: new Date().toISOString() }, { merge: true });
  const citizen = { uid, phone };
  return { ok: true, token: await signToken(citizen), citizen };
}

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");

async function signToken(c: Citizen): Promise<string> {
  const payload = b64(JSON.stringify({ uid: c.uid, phone: c.phone, exp: Date.now() + SESSION_TTL_MS }));
  const sig = createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export async function verifyToken(token: string): Promise<Citizen | null> {
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = createHmac("sha256", await sessionSecret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { uid: string; phone: string; exp: number };
    return p.exp > Date.now() ? { uid: p.uid, phone: p.phone } : null;
  } catch {
    return null;
  }
}

/** Citizen from `Authorization: Bearer <token>`, or null for guests. */
export async function citizenFrom(req: Request): Promise<Citizen | null> {
  const h = req.header("authorization") ?? "";
  return h.startsWith("Bearer ") ? verifyToken(h.slice(7)) : null;
}
