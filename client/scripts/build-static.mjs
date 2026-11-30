// Static export for Firebase Hosting. The /api proxy route is Docker-only
// (Hosting rewrites /api/** straight to the `api` function), so it is moved
// aside during the export build and always restored.
import { execSync } from "node:child_process";
import { existsSync, renameSync } from "node:fs";

const route = "app/api";
const parked = ".api-parked";
if (existsSync(parked)) renameSync(parked, route); // recover from an interrupted run
renameSync(route, parked);
try {
  execSync("next build", { stdio: "inherit", env: { ...process.env, NEXT_OUTPUT: "export" } });
} finally {
  renameSync(parked, route);
}
