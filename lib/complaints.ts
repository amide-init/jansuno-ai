// Complaint service: create-or-merge, status, follow-up and escalation.
import { getDb } from "@/lib/db";
import { findDuplicate, priorityFor } from "@/lib/dedup";
import { CATEGORY_HI, STATUS_HI, spellId } from "@/lib/i18n/hi";
import { nextComplaintId, normalizeComplaintId } from "@/lib/ids";
import { getAdapter } from "@/lib/router";
import type { Category, Complaint, ComplaintEvent, Status } from "@/lib/types";

interface Row {
  id: string; category: Category; department: string; description: string; landmark: string | null;
  lat: number; lng: number; ward: string; ward_name: string; zone: string; zone_name: string;
  channels: string; escalation: string; status: Status; report_count: number; priority: number;
  photo: string | null; created_at: string; updated_at: string;
}

function toComplaint(r: Row): Complaint {
  return {
    id: r.id, category: r.category, department: r.department, description: r.description,
    landmark: r.landmark, lat: r.lat, lng: r.lng, ward: r.ward, wardName: r.ward_name,
    zone: r.zone, zoneName: r.zone_name, channels: JSON.parse(r.channels), escalation: JSON.parse(r.escalation),
    status: r.status, reportCount: r.report_count, priority: r.priority, photo: r.photo,
    createdAt: r.created_at, updatedAt: r.updated_at,
  };
}

function addEvent(id: string, type: ComplaintEvent["type"], note: string | null, at: string) {
  getDb().prepare("INSERT INTO events (complaint_id, type, note, created_at) VALUES (?, ?, ?, ?)").run(id, type, note, at);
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
}

export interface CreateResult {
  complaint: Complaint;
  merged: boolean;
  distance?: number;
}

export function createOrMerge(input: NewComplaint): CreateResult {
  const db = getDb();
  const adapter = getAdapter();
  const now = new Date().toISOString();

  return db.transaction((): CreateResult => {
    const dup = findDuplicate(db, input.category, input.lat, input.lng);

    if (dup) {
      const count = dup.reportCount + 1;
      db.prepare("UPDATE complaints SET report_count = ?, priority = ?, updated_at = ?, photo = COALESCE(photo, ?) WHERE id = ?")
        .run(count, priorityFor(count), now, input.photo ?? null, dup.id);
      db.prepare("INSERT INTO reports (complaint_id, transcript, phone, consent, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(dup.id, input.transcript, input.phone ?? null, input.consent ? 1 : 0, now);
      addEvent(dup.id, "merged", `${count}वीं रिपोर्ट, ${dup.distance} मीटर दूर से`, now);
      return { complaint: getComplaint(dup.id)!, merged: true, distance: dup.distance };
    }

    const id = nextComplaintId(db, adapter.idPrefix);
    const area = adapter.resolveArea(input.lat, input.lng);
    const routed = adapter.route({ id, category: input.category, description: input.description, lat: input.lat, lng: input.lng, area });

    db.prepare(
      `INSERT INTO complaints (id, category, department, description, landmark, lat, lng, ward, ward_name, zone, zone_name,
        channels, escalation, status, report_count, priority, photo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'routed', 1, 1, ?, ?, ?)`,
    ).run(
      id, input.category, routed.department, input.description, input.landmark ?? null, input.lat, input.lng,
      area.ward, area.wardName, area.zone, area.zoneName, JSON.stringify(routed.channels), JSON.stringify(routed.escalation),
      input.photo ?? null, now, now,
    );
    db.prepare("INSERT INTO reports (complaint_id, transcript, phone, consent, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, input.transcript, input.phone ?? null, input.consent ? 1 : 0, now);
    addEvent(id, "created", `${routed.department} को भेजी गई`, now);
    return { complaint: getComplaint(id)!, merged: false };
  })();
}

export function resolveId(raw: string): string | null {
  return normalizeComplaintId(raw, getAdapter().idPrefix);
}

export function getComplaint(id: string): Complaint | null {
  const row = getDb().prepare("SELECT * FROM complaints WHERE id = ?").get(id) as Row | undefined;
  return row ? toComplaint(row) : null;
}

export function getEvents(id: string): ComplaintEvent[] {
  return (getDb()
    .prepare("SELECT type, note, created_at FROM events WHERE complaint_id = ? ORDER BY id")
    .all(id) as { type: ComplaintEvent["type"]; note: string | null; created_at: string }[])
    .map((e) => ({ type: e.type, note: e.note, createdAt: e.created_at }));
}

export function listComplaints(filter: { ward?: string; status?: string } = {}): Complaint[] {
  const where: string[] = [];
  const args: string[] = [];
  if (filter.ward) { where.push("ward = ?"); args.push(filter.ward); }
  if (filter.status) { where.push("status = ?"); args.push(filter.status); }
  const sql = `SELECT * FROM complaints ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY updated_at DESC LIMIT 200`;
  return (getDb().prepare(sql).all(...args) as Row[]).map((r) => ({ ...toComplaint(r), photo: null }));
}

export interface WardSummary {
  ward: string; wardName: string; zoneName: string;
  total: number; open: number; escalated: number; resolved: number; reports: number;
}

export function wardSummary(): WardSummary[] {
  return getDb().prepare(
    `SELECT ward, ward_name AS wardName, zone_name AS zoneName, COUNT(*) AS total,
       SUM(status IN ('routed','follow_up_pending')) AS open,
       SUM(status = 'escalated') AS escalated,
       SUM(status = 'resolved') AS resolved,
       SUM(report_count) AS reports
     FROM complaints GROUP BY ward ORDER BY escalated DESC, open DESC`,
  ).all() as WardSummary[];
}

/** Demo stand-in for the "N days later" IVR/WhatsApp check-in. */
export function askFollowUp(id: string): Complaint | null {
  const c = getComplaint(id);
  if (!c || c.status === "resolved") return c;
  const now = new Date().toISOString();
  getDb().prepare("UPDATE complaints SET status = 'follow_up_pending', updated_at = ? WHERE id = ?").run(now, id);
  addEvent(id, "followup_asked", "3 दिन बाद पुष्टि कॉल (सिमुलेशन)", now);
  return getComplaint(id);
}

export function recordFollowUp(id: string, fixed: boolean): Complaint | null {
  const c = getComplaint(id);
  if (!c) return null;
  const db = getDb();
  const now = new Date().toISOString();
  db.transaction(() => {
    if (fixed) {
      db.prepare("UPDATE complaints SET status = 'resolved', updated_at = ? WHERE id = ?").run(now, id);
      addEvent(id, "followup_yes", "नागरिक ने पुष्टि की: ठीक हो गया", now);
      addEvent(id, "resolved", null, now);
    } else {
      db.prepare("UPDATE complaints SET status = 'escalated', priority = MIN(5, priority + 1), updated_at = ? WHERE id = ?").run(now, id);
      addEvent(id, "followup_no", "नागरिक ने बताया: अभी ठीक नहीं हुआ", now);
      addEvent(id, "escalated", c.escalation[0]?.label ?? "ज़ोनल अधिकारी", now);
    }
  })();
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
