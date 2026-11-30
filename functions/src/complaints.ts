// Complaint service on Firestore: create-or-merge, status, follow-up, escalation.
import { FieldValue } from "firebase-admin/firestore";
import { col, db } from "./db";
import { BOX_DEG, nearestDuplicate, priorityFor, type Candidate, type DuplicateMatch } from "./domain/dedup";
import { CATEGORY_HI, STATUS_HI, spellId } from "./domain/i18n";
import { formatComplaintId, normalizeComplaintId } from "./domain/ids";
import { getAdapter } from "./domain/router";
import type { Category, Complaint, ComplaintEvent, Status } from "./domain/types";

// `citizens` = uids of logged-in, non-anonymous reporters. Never sent to clients.
type StoredComplaint = Omit<Complaint, "photo"> & { hasPhoto: boolean; citizens?: string[] };

function toComplaint(d: StoredComplaint, photo: string | null = null): Complaint {
  const { hasPhoto: _ignored, citizens: _private, ...rest } = d;
  return { ...rest, photo };
}

export interface NewComplaint {
  category: Category;
  transcript: string;
  description: string;
  landmark?: string;
  lat: number;
  lng: number;
  photo?: string;
  phone?: string;
  consent: boolean;
  /** Logged-in citizen uid, or null when filed anonymously / as a guest. */
  citizenId?: string | null;
}

export interface CreateResult {
  complaint: Complaint;
  merged: boolean;
  distance?: number;
}

function nearbyQuery(category: Category, lat: number) {
  return col.complaints()
    .where("category", "==", category)
    .where("lat", ">=", lat - BOX_DEG)
    .where("lat", "<=", lat + BOX_DEG);
}

function toCandidates(snap: FirebaseFirestore.QuerySnapshot): Candidate[] {
  return snap.docs.map((d) => {
    const c = d.data() as StoredComplaint;
    return { id: d.id, lat: c.lat, lng: c.lng, status: c.status, reportCount: c.reportCount };
  });
}

/** Read-only duplicate check (used by the agent before confirming). */
export async function findDuplicate(category: Category, lat: number, lng: number): Promise<DuplicateMatch | null> {
  return nearestDuplicate(lat, lng, toCandidates(await nearbyQuery(category, lat).get()));
}

export async function createOrMerge(input: NewComplaint): Promise<CreateResult> {
  const adapter = getAdapter();
  const now = new Date();
  const iso = now.toISOString();
  const counterRef = col.counters().doc(`${adapter.idPrefix}-${now.getFullYear()}`);

  const result = await db.runTransaction(async (tx) => {
    // All reads first (Firestore transaction rule), then writes.
    const dup = nearestDuplicate(input.lat, input.lng, toCandidates(await tx.get(nearbyQuery(input.category, input.lat))));

    if (dup) {
      const ref = col.complaints().doc(dup.id);
      const current = (await tx.get(ref)).data() as StoredComplaint;
      const count = current.reportCount + 1;
      const addPhoto = Boolean(input.photo && !current.hasPhoto);
      tx.update(ref, {
        reportCount: count, priority: priorityFor(count), updatedAt: iso,
        ...(addPhoto ? { hasPhoto: true } : {}),
        ...(input.citizenId ? { citizens: FieldValue.arrayUnion(input.citizenId) } : {}),
      });
      if (addPhoto) tx.set(col.photos().doc(dup.id), { dataUrl: input.photo });
      tx.create(ref.collection("reports").doc(), { transcript: input.transcript, phone: input.phone ?? null, consent: input.consent, citizenId: input.citizenId ?? null, anonymous: !input.citizenId, createdAt: iso });
      tx.create(ref.collection("events").doc(), { type: "merged", note: `${count}वीं रिपोर्ट, ${dup.distance} मीटर दूर से`, createdAt: iso });
      return { id: dup.id, merged: true, distance: dup.distance };
    }

    const seq = (((await tx.get(counterRef)).data()?.seq as number | undefined) ?? 0) + 1;
    const id = formatComplaintId(adapter.idPrefix, now.getFullYear(), seq);
    const area = adapter.resolveArea(input.lat, input.lng);
    const routed = adapter.route({ id, category: input.category, description: input.description, lat: input.lat, lng: input.lng, area });
    const ref = col.complaints().doc(id);

    const doc: StoredComplaint = {
      id, category: input.category, department: routed.department, description: input.description,
      landmark: input.landmark ?? null, lat: input.lat, lng: input.lng,
      ward: area.ward, wardName: area.wardName, zone: area.zone, zoneName: area.zoneName,
      channels: routed.channels, escalation: routed.escalation, status: "routed",
      reportCount: 1, priority: 1, hasPhoto: Boolean(input.photo), createdAt: iso, updatedAt: iso,
      citizens: input.citizenId ? [input.citizenId] : [],
    };
    tx.set(counterRef, { seq });
    tx.create(ref, doc);
    if (input.photo) tx.set(col.photos().doc(id), { dataUrl: input.photo });
    tx.create(ref.collection("reports").doc(), { transcript: input.transcript, phone: input.phone ?? null, consent: input.consent, citizenId: input.citizenId ?? null, anonymous: !input.citizenId, createdAt: iso });
    tx.create(ref.collection("events").doc(), { type: "created", note: `${routed.department} को भेजी गई`, createdAt: iso });
    return { id, merged: false as const, distance: undefined };
  });

  return { complaint: (await getComplaint(result.id))!, merged: result.merged, distance: result.distance };
}

export function resolveId(raw: string): string | null {
  return normalizeComplaintId(raw, getAdapter().idPrefix);
}

export async function getComplaint(id: string, withPhoto = true): Promise<Complaint | null> {
  const snap = await col.complaints().doc(id).get();
  if (!snap.exists) return null;
  const d = snap.data() as StoredComplaint;
  const photo = withPhoto && d.hasPhoto ? ((await col.photos().doc(id).get()).data()?.dataUrl as string | undefined) ?? null : null;
  return toComplaint(d, photo);
}

export async function getEvents(id: string): Promise<ComplaintEvent[]> {
  const snap = await col.complaints().doc(id).collection("events").orderBy("createdAt").get();
  return snap.docs.map((d) => d.data() as ComplaintEvent);
}

export async function listComplaints(filter: { ward?: string; status?: string } = {}): Promise<Complaint[]> {
  const snap = await col.complaints().orderBy("updatedAt", "desc").limit(300).get();
  return snap.docs
    .map((d) => toComplaint(d.data() as StoredComplaint))
    .filter((c) => (!filter.ward || c.ward === filter.ward) && (!filter.status || c.status === filter.status));
}

/** Complaints a logged-in citizen reported (not their anonymous ones). */
export async function listForCitizen(uid: string): Promise<Complaint[]> {
  const snap = await col.complaints().where("citizens", "array-contains", uid).limit(100).get();
  return snap.docs.map((d) => toComplaint(d.data() as StoredComplaint)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export interface WardSummary {
  ward: string; wardName: string; zoneName: string;
  total: number; open: number; escalated: number; resolved: number; reports: number;
}

export function wardSummary(complaints: Complaint[]): WardSummary[] {
  const map = new Map<string, WardSummary>();
  for (const c of complaints) {
    const w = map.get(c.ward) ?? { ward: c.ward, wardName: c.wardName, zoneName: c.zoneName, total: 0, open: 0, escalated: 0, resolved: 0, reports: 0 };
    w.total += 1;
    w.reports += c.reportCount;
    if (c.status === "escalated") w.escalated += 1;
    else if (c.status === "resolved") w.resolved += 1;
    else w.open += 1;
    map.set(c.ward, w);
  }
  return [...map.values()].sort((a, b) => b.escalated - a.escalated || b.open - a.open);
}

async function addEvent(id: string, type: ComplaintEvent["type"], note: string | null) {
  await col.complaints().doc(id).collection("events").add({ type, note, createdAt: new Date().toISOString() });
}

/** Demo stand-in for the "N days later" IVR/WhatsApp check-in. */
export async function askFollowUp(id: string): Promise<Complaint | null> {
  const c = await getComplaint(id, false);
  if (!c || c.status === "resolved") return c;
  await col.complaints().doc(id).update({ status: "follow_up_pending", updatedAt: new Date().toISOString() });
  await addEvent(id, "followup_asked", "3 दिन बाद पुष्टि कॉल (सिमुलेशन)");
  return getComplaint(id);
}

export async function recordFollowUp(id: string, fixed: boolean): Promise<Complaint | null> {
  const c = await getComplaint(id, false);
  if (!c) return null;
  const now = new Date().toISOString();
  const ref = col.complaints().doc(id);
  if (fixed) {
    await ref.update({ status: "resolved", updatedAt: now });
    await addEvent(id, "followup_yes", "नागरिक ने पुष्टि की: ठीक हो गया");
    await addEvent(id, "resolved", null);
  } else {
    await ref.update({ status: "escalated", priority: Math.min(5, c.priority + 1), updatedAt: now });
    await addEvent(id, "followup_no", "नागरिक ने बताया: अभी ठीक नहीं हुआ");
    await addEvent(id, "escalated", c.escalation[0]?.label ?? "ज़ोनल अधिकारी");
  }
  return getComplaint(id);
}

/** One spoken Hindi sentence describing where the complaint stands. */
export function statusSentence(c: Complaint): string {
  const cat = CATEGORY_HI[c.category];
  const people = c.reportCount > 1 ? ` अब तक ${c.reportCount} लोगों ने यह समस्या बताई है।` : "";
  const id = spellId(c.id);
  switch (c.status) {
    case "routed":
      return `शिकायत ${id}, ${cat} की, ${c.wardName} क्षेत्र से, ${c.department} को भेजी गई है।${people}`;
    case "follow_up_pending":
      return `शिकायत ${id} पर हम आपसे पुष्टि का इंतज़ार कर रहे हैं कि समस्या ठीक हुई या नहीं।${people}`;
    case "escalated":
      return `शिकायत ${id} ठीक नहीं हुई थी, इसलिए इसे ${c.escalation[0]?.label ?? "ज़ोनल अधिकारी"} को आगे बढ़ा दिया गया है।${people}`;
    case "resolved":
      return `शिकायत ${id} हल हो गई है। धन्यवाद!`;
    default:
      return `शिकायत ${id}: ${STATUS_HI[c.status as Status] ?? c.status}`;
  }
}
