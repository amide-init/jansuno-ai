// Firebase Cloud Functions entry. Locally this runs in the Emulator Suite
// (project "demo-jansuno") — no Firebase account or credentials needed.
import { setGlobalOptions } from "firebase-functions/v2";
import { onRequest } from "firebase-functions/v2/https";
import { app } from "./app";

setGlobalOptions({ region: "asia-south1", maxInstances: 10 });

export const api = onRequest({ timeoutSeconds: 60, memory: "512MiB", invoker: "public" }, app);
