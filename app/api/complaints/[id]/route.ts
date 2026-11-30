import { getComplaint, getEvents, resolveId, statusSentence } from "@/lib/complaints";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = resolveId(decodeURIComponent(raw));
  const complaint = id ? getComplaint(id) : null;
  if (!complaint) return Response.json({ error: "not found", id }, { status: 404 });
  return Response.json({ complaint, events: getEvents(complaint.id), sentence: statusSentence(complaint) });
}
