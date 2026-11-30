// firebase-admin auto-connects to the Firestore emulator when
// FIRESTORE_EMULATOR_HOST is set (the Functions emulator sets it for us).
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

if (!getApps().length) initializeApp();

export const db = getFirestore();
db.settings({ ignoreUndefinedProperties: true });

export const col = {
  complaints: () => db.collection("complaints"),
  counters: () => db.collection("counters"),
  photos: () => db.collection("photos"),
  sessions: () => db.collection("sessions"),
  users: () => db.collection("users"),
};
