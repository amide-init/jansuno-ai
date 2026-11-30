// Agent memory: one Firestore doc per conversation thread.
import { randomUUID } from "node:crypto";
import { col } from "../db";
import { getAiMode } from "../env";
import { graph, type AgentInput, type State } from "./graph";

const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
// Transient per-turn fields are not persisted.
const TRANSIENT = new Set<keyof State>(["input", "reply", "trace"]);

export interface AgentTurn {
  threadId: string;
  reply: string;
  expect: State["expect"];
  mode: State["mode"];
  stage: State["stage"];
  trace: string[];
  summary: {
    category: State["category"];
    department: State["department"];
    area: State["area"];
    duplicate: State["duplicate"];
    landmark: State["landmark"];
    duration: State["duration"];
  };
  complaint: State["complaint"];
  merged: boolean;
  anonymous: boolean;
}

export async function runTurn(threadId: string | undefined, input: AgentInput, citizenId: string | null = null): Promise<AgentTurn> {
  const id = threadId && /^[\w-]{8,64}$/.test(threadId) ? threadId : randomUUID();
  const ref = col.sessions().doc(id);
  const snap = await ref.get();
  const saved = snap.exists && Date.now() - (snap.data()!.updatedAt as number) < SESSION_TTL_MS
    ? (snap.data()!.state as Partial<State>)
    : {};

  const result = (await graph.invoke({ ...saved, input, trace: [], mode: getAiMode(), citizenId })) as State;

  const toSave = Object.fromEntries(Object.entries(result).filter(([k]) => !TRANSIENT.has(k as keyof State)));
  await ref.set({ state: toSave, updatedAt: Date.now() });

  return {
    threadId: id,
    reply: result.reply,
    expect: result.expect,
    mode: result.mode,
    stage: result.stage,
    trace: result.trace,
    summary: {
      category: result.category, department: result.department, area: result.area,
      duplicate: result.duplicate, landmark: result.landmark, duration: result.duration,
    },
    complaint: result.complaint,
    merged: result.merged,
    anonymous: !citizenId,
  };
}
