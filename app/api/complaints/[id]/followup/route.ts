import { askFollowUp, getEvents, recordFollowUp, resolveId, statusSentence } from "@/lib/complaints";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// { simulate: true }  → "3 days later" check-in (demo stand-in for IVR/WhatsApp)
// { fixed: boolean }  → citizen's answer: resolve or escalate
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id: raw } = await params;
  const id = resolveId(decodeURIComponent(raw));
  const b = (await req.json().catch(() => ({}))) as { simulate?: unknown; fixed?: unknown };

  if (!id) return Response.json({ error: "not found" }, { status: 404 });
  let complaint;
  if (b.simulate === true) complaint = askFollowUp(id);
  else if (typeof b.fixed === "boolean") complaint = recordFollowUp(id, b.fixed);
  else return Response.json({ error: "send { simulate: true } or { fixed: boolean }" }, { status: 400 });

  if (!complaint) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ complaint, events: getEvents(complaint.id), sentence: statusSentence(complaint) });
}
