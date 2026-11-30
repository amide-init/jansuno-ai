import type Database from "better-sqlite3";

/** Next sequential ID like RNC-2026-0042. Call inside a transaction. */
export function nextComplaintId(db: Database.Database, prefix: string, now = new Date()): string {
  const year = now.getFullYear();
  const like = `${prefix}-${year}-%`;
  const row = db
    .prepare("SELECT id FROM complaints WHERE id LIKE ? ORDER BY id DESC LIMIT 1")
    .get(like) as { id: string } | undefined;
  const last = row ? Number(row.id.split("-")[2]) : 0;
  return `${prefix}-${year}-${String(last + 1).padStart(4, "0")}`;
}

/**
 * Accepts what a citizen might say or type — "RNC-2026-0042", "rnc 2026 42",
 * "42", "० ० ४ २" — and returns a canonical ID.
 */
export function normalizeComplaintId(input: string, prefix: string, now = new Date()): string | null {
  const devanagari = "०१२३४५६७८९";
  const ascii = input
    .replace(/[०-९]/g, (d) => String(devanagari.indexOf(d)))
    .toUpperCase();
  const full = ascii.match(/([A-Z]{2,5})\W*(\d{4})\W*(\d{1,4})/);
  if (full) return `${full[1]}-${full[2]}-${full[3].padStart(4, "0")}`;
  const digits = ascii.replace(/\D/g, "");
  if (!digits) return null;
  if (digits.length >= 5 && digits.length <= 8) {
    return `${prefix}-${digits.slice(0, 4)}-${digits.slice(4).padStart(4, "0")}`;
  }
  if (digits.length <= 4) return `${prefix}-${now.getFullYear()}-${digits.padStart(4, "0")}`;
  return null;
}
