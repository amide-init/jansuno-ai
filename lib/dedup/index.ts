import type Database from "better-sqlite3";
import { haversineMeters } from "@/lib/geo";
import type { Category } from "@/lib/types";

export const MERGE_RADIUS_M = 100;

export interface DuplicateMatch {
  id: string;
  distance: number;
  reportCount: number;
}

/** Nearest open complaint of the same category within MERGE_RADIUS_M, if any. */
export function findDuplicate(
  db: Database.Database,
  category: Category,
  lat: number,
  lng: number,
): DuplicateMatch | null {
  // Cheap bounding box (~0.002° ≈ 220 m) before the exact haversine check.
  const box = 0.002;
  const rows = db
    .prepare(
      `SELECT id, lat, lng, report_count FROM complaints
       WHERE category = ? AND status != 'resolved'
         AND lat BETWEEN ? AND ? AND lng BETWEEN ? AND ?`,
    )
    .all(category, lat - box, lat + box, lng - box, lng + box) as {
    id: string; lat: number; lng: number; report_count: number;
  }[];

  let best: DuplicateMatch | null = null;
  for (const r of rows) {
    const distance = haversineMeters(lat, lng, r.lat, r.lng);
    if (distance <= MERGE_RADIUS_M && (!best || distance < best.distance)) {
      best = { id: r.id, distance: Math.round(distance), reportCount: r.report_count };
    }
  }
  return best;
}

/** More citizens reporting the same issue → higher priority (1–5). */
export function priorityFor(reportCount: number): number {
  return Math.min(5, 1 + Math.floor(reportCount / 3));
}
