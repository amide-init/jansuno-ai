// Proxies /api/* to the Firebase backend (Cloud Functions `api`).
// Docker: http://firebase:5001/demo-jansuno/asia-south1/api (emulator)
// Cloud:  https://asia-south1-<project>.cloudfunctions.net/api
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const BASE = (process.env.FIREBASE_API_URL || "http://127.0.0.1:5001/demo-jansuno/asia-south1/api").replace(/\/+$/, "");
const TIMEOUT_MS = 30_000;

async function proxy(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const search = new URL(req.url).search;
  const target = `${BASE}/${path.map(encodeURIComponent).join("/")}${search}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(target, {
      method: req.method,
      headers: {
        "content-type": req.headers.get("content-type") ?? "application/json",
        ...(req.headers.get("authorization") ? { authorization: req.headers.get("authorization")! } : {}),
      },
      body: req.method === "GET" || req.method === "HEAD" ? undefined : await req.text(),
      signal: controller.signal,
      cache: "no-store",
    });
    return new Response(res.body, {
      status: res.status,
      headers: { "content-type": res.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json(
      { error: "backend starting", backend: "firebase", hint: "Firebase emulator is not reachable yet — retry in a few seconds." },
      { status: 503 },
    );
  } finally {
    clearTimeout(timer);
  }
}

export const GET = proxy;
export const POST = proxy;
