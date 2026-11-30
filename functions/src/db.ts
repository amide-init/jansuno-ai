// firebase-admin auto-connects to the Firestore emulator when
// FIRESTORE_EMULATOR_HOST is set (the Functions emulator sets it for us).
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getEnv } from "./env";

if (!getApps().length) initializeApp();

const dbId = getEnv().firestoreDatabase;
export const db = dbId === "(default)" ? getFirestore() : getFirestore(dbId);
db.settings({ ignoreUndefinedProperties: true });

export const col = {
  complaints: () => db.collection("complaints"),
  counters: () => db.collection("counters"),
  photos: () => db.collection("photos"),
  sessions: () => db.collection("sessions"),
  users: () => db.collection("users"),
};
