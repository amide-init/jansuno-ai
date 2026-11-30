import { getAiMode } from "@/lib/env";
import { getAdapter } from "@/lib/router";

export const dynamic = "force-dynamic";

export function GET() {
  const adapter = getAdapter();
  return Response.json({ ok: true, aiMode: getAiMode(), city: adapter.city, cityName: adapter.cityName, center: adapter.center });
}
