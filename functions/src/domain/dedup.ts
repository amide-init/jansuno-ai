import { haversineMeters } from "./geo";

export const MERGE_RADIUS_M = 100;
/** ~0.002° latitude ≈ 220 m: cheap pre-filter before the exact haversine check. */
export const BOX_DEG = 0.002;

export interface Candidate {
  id: string;
  lat: number;
  lng: number;
  status: string;
  reportCount: number;
}

export interface DuplicateMatch {
  id: string;
  distance: number;
  reportCount: number;
}

/** Nearest open candidate within MERGE_RADIUS_M, if any. */
export function nearestDuplicate(lat: number, lng: number, candidates: Candidate[]): DuplicateMatch | null {
  let best: DuplicateMatch | null = null;
  for (const c of candidates) {
    if (c.status === "resolved" || Math.abs(c.lng - lng) > BOX_DEG) continue;
    const distance = haversineMeters(lat, lng, c.lat, c.lng);
    if (distance <= MERGE_RADIUS_M && (!best || distance < best.distance)) {
      best = { id: c.id, distance: Math.round(distance), reportCount: c.reportCount };
    }
  }
  return best;
}

/** More citizens reporting the same issue → higher priority (1–5). */
export function priorityFor(reportCount: number): number {
  return Math.min(5, 1 + Math.floor(reportCount / 3));
}
