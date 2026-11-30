import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { getEnv } from "@/lib/env";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS complaints (
  id            TEXT PRIMARY KEY,
  category      TEXT NOT NULL,
  department    TEXT NOT NULL,
  description   TEXT NOT NULL,
  landmark      TEXT,
  lat           REAL NOT NULL,
  lng           REAL NOT NULL,
  ward          TEXT NOT NULL,
  ward_name     TEXT NOT NULL,
  zone          TEXT NOT NULL,
  zone_name     TEXT NOT NULL,
  channels      TEXT NOT NULL,
  escalation    TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'routed',
  report_count  INTEGER NOT NULL DEFAULT 1,
  priority      INTEGER NOT NULL DEFAULT 1,
  photo         TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_complaints_open ON complaints (category, status);
CREATE INDEX IF NOT EXISTS idx_complaints_ward ON complaints (ward);

CREATE TABLE IF NOT EXISTS reports (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id  TEXT NOT NULL REFERENCES complaints(id),
  transcript    TEXT NOT NULL,
  phone         TEXT,
  consent       INTEGER NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  complaint_id  TEXT NOT NULL REFERENCES complaints(id),
  type          TEXT NOT NULL,
  note          TEXT,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_complaint ON events (complaint_id);
`;

// Cache on globalThis so Next.js dev hot-reload doesn't open many handles.
const globalForDb = globalThis as unknown as { __jansunoDb?: Database.Database };

export function getDb(): Database.Database {
  if (globalForDb.__jansunoDb) return globalForDb.__jansunoDb;
  const file = path.resolve(getEnv().databasePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  globalForDb.__jansunoDb = db;
  return db;
}
