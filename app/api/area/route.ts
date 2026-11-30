import { isValidLatLng } from "@/lib/geo";
import { getAdapter } from "@/lib/router";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!isValidLatLng(lat, lng)) return Response.json({ error: "invalid lat/lng" }, { status: 400 });
  return Response.json(getAdapter().resolveArea(lat, lng));
}
