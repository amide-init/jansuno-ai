import { createOrMerge, listComplaints, statusSentence, wardSummary } from "@/lib/complaints";
import { isValidLatLng } from "@/lib/geo";
import { CATEGORIES, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_PHOTO_CHARS = 1_500_000; // ~1 MB data URL after client-side resize

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

  const category = b.category as Category;
  if (!CATEGORIES.includes(category)) return Response.json({ error: "invalid category" }, { status: 400 });
  if (!isValidLatLng(b.lat, b.lng)) return Response.json({ error: "invalid location" }, { status: 400 });
  if (b.consent !== true) return Response.json({ error: "consent is required" }, { status: 400 });

  const transcript = str(b.transcript, 2000);
  const description = str(b.description, 2000) || transcript;
  if (!description) return Response.json({ error: "description is required" }, { status: 400 });

  const photo = str(b.photo, MAX_PHOTO_CHARS + 1);
  if (photo && (!photo.startsWith("data:image/") || photo.length > MAX_PHOTO_CHARS)) {
    return Response.json({ error: "invalid photo" }, { status: 400 });
  }

  const result = createOrMerge({
    category,
    transcript: transcript || description,
    description,
    landmark: str(b.landmark, 200) || undefined,
    lat: b.lat as number,
    lng: b.lng as number,
    photo: photo || undefined,
    phone: str(b.phone, 20) || undefined,
    consent: true,
  });

  return Response.json(
    { ...result, sentence: statusSentence(result.complaint) },
    { status: result.merged ? 200 : 201 },
  );
}

export function GET(req: Request) {
  const url = new URL(req.url);
  const ward = url.searchParams.get("ward") ?? undefined;
  const status = url.searchParams.get("status") ?? undefined;
  return Response.json({ complaints: listComplaints({ ward, status }), wards: wardSummary() });
}
