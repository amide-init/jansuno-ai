// JanSuno grievance agent, built with LangGraph.
//
// Turn-based: each HTTP turn loads the saved state, adds the citizen's input,
// and runs the graph until it reaches the next question (an ask_* node → END).
// LLM nodes use gpt-6-luna when OPENAI_API_KEY is set, else rule-based logic,
// so the agent works fully without any key.
import { Annotation, END, START, StateGraph } from "@langchain/langgraph";
import { createOrMerge, findDuplicate, getComplaint, resolveId, statusSentence } from "../complaints";
import { classifyText, extractDuration, followUpsFor } from "../domain/classifier";
import { CATEGORY_HI, hi, isNo, isSkip, isYes } from "../domain/i18n";
import { getAdapter } from "../domain/router";
import type { Area, Category, Complaint, FollowUpQuestion } from "../domain/types";
import { llmPhraseQuestion, llmUnderstand } from "../llm";

export type Stage = "start" | "issue" | "category" | "followup" | "location" | "photo" | "confirm" | "done";
export type Expect = "text" | "category" | "location" | "photo" | "yesno" | "done";

export type AgentInput =
  | { type: "start" }
  | { type: "text"; text: string }
  | { type: "category"; category: Category }
  | { type: "location"; lat: number; lng: number }
  | { type: "photo"; photo: string | null };

const last = <T>(fallback: T) => Annotation<T>({ reducer: (_a, b) => b, default: () => fallback });

export const AgentState = Annotation.Root({
  stage: last<Stage>("start"),
  input: last<AgentInput | null>(null),
  issue: last<string>(""),
  category: last<Category | null>(null),
  department: last<string | null>(null),
  duration: last<string | null>(null),
  landmark: last<string | null>(null),
  detail: last<string | null>(null),
  summary: last<string | null>(null),
  questions: last<FollowUpQuestion[]>([]),
  qIndex: last<number>(0),
  location: last<{ lat: number; lng: number } | null>(null),
  area: last<Area | null>(null),
  duplicate: last<{ id: string; reportCount: number; distance: number } | null>(null),
  photo: last<string | null>(null),
  complaint: last<Complaint | null>(null),
  merged: last<boolean>(false),
  mode: last<"llm" | "basic">("basic"),
  /** Set by the API on every turn from the login token + anonymous choice. */
  citizenId: last<string | null>(null),
  reply: last<string>(""),
  expect: last<Expect>("text"),
  trace: Annotation<string[]>({ reducer: (a, b) => a.concat(b), default: () => [] }),
});

export type State = typeof AgentState.State;
type Update = typeof AgentState.Update;

const STATUS_WORDS = /(स्थिति|स्टेटस|क्या हुआ|कहाँ तक|status|kya hua|शिकायत नंबर|complaint number)/i;
const textOf = (s: State) => (s.input?.type === "text" ? s.input.text.trim() : "");

const RESET: Update = {
  issue: "", category: null, department: null, duration: null, landmark: null, detail: null, summary: null,
  questions: [], qIndex: 0, location: null, area: null, duplicate: null, photo: null, complaint: null, merged: false,
};

/* ───────────────────────── nodes ───────────────────────── */

function greet(): Update {
  return { ...RESET, trace: ["greet"], stage: "issue", expect: "text", reply: hi.greet };
}

async function understand(s: State): Promise<Update> {
  const text = textOf(s);
  const llm = await llmUnderstand(text);
  const wantsStatus = llm ? llm.intent === "status" : STATUS_WORDS.test(text) && resolveId(text) !== null;
  if (wantsStatus) return { ...RESET, trace: ["understand → status"], mode: llm ? "llm" : "basic", issue: llm?.complaintId || text };

  const rules = classifyText(text);
  const category = (llm && llm.category !== "none" ? llm.category : null) ?? rules.category;
  return {
    ...RESET,
    trace: [`understand (${llm ? "gpt" : "rules"})`],
    mode: llm ? "llm" : "basic",
    issue: text,
    category,
    department: category ? getAdapter().departmentFor(category) : null,
    duration: llm?.duration || extractDuration(text) || null,
    landmark: llm?.landmark || null,
    summary: llm?.summary || null,
  };
}

function askCategory(): Update {
  return { trace: ["ask_category"], stage: "category", expect: "category", reply: hi.askCategory };
}

function takeCategory(s: State): Update {
  let category: Category | null = null;
  if (s.input?.type === "category") category = s.input.category;
  else if (s.input?.type === "text") category = classifyText(`${s.issue} ${s.input.text}`).category;
  return {
    trace: ["take_category"],
    category,
    department: category ? getAdapter().departmentFor(category) : null,
    duration: s.duration ?? (s.input?.type === "text" ? extractDuration(s.input.text) ?? null : null),
  };
}

function planFollowUps(s: State): Update {
  const questions = followUpsFor(s.category!, { duration: s.duration ?? undefined, landmark: s.landmark ?? undefined });
  return { trace: ["plan_followups"], questions, qIndex: 0 };
}

async function askFollowUp(s: State): Promise<Update> {
  const q = s.questions[s.qIndex];
  const phrased = await llmPhraseQuestion(q, s.summary ?? s.issue);
  const intro = s.qIndex === 0 ? `${hi.understood(CATEGORY_HI[s.category!])} ` : "";
  return { trace: [`ask_followup:${q.key}`], stage: "followup", expect: "text", reply: intro + (phrased ?? q.question) };
}

function takeAnswer(s: State): Update {
  const q = s.questions[s.qIndex];
  const text = textOf(s);
  return { trace: [`take_answer:${q.key}`], [q.key]: text, qIndex: s.qIndex + 1 } as Update;
}

function askLocation(s: State): Update {
  const intro = s.questions.length ? "धन्यवाद।" : hi.understood(CATEGORY_HI[s.category!]);
  return { trace: ["ask_location"], stage: "location", expect: "location", reply: `${intro} ${hi.askLocation}` };
}

function resolveArea(s: State): Update {
  if (s.input?.type !== "location") return { trace: ["resolve_area:skip"] };
  const { lat, lng } = s.input;
  return { trace: ["resolve_area"], location: { lat, lng }, area: getAdapter().resolveArea(lat, lng) };
}

async function checkDuplicate(s: State): Promise<Update> {
  const d = await findDuplicate(s.category!, s.location!.lat, s.location!.lng);
  return { trace: [d ? `check_duplicate:found ${d.id}` : "check_duplicate:none"], duplicate: d };
}

function askPhoto(s: State): Update {
  const dupNote = s.duplicate
    ? `यह समस्या यहाँ पहले से दर्ज है — ${s.duplicate.reportCount === 1 ? "1 व्यक्ति बता चुका है" : `${s.duplicate.reportCount} लोग बता चुके हैं`}। आपकी रिपोर्ट इसमें जुड़कर प्राथमिकता बढ़ाएगी। `
    : `जगह: ${s.area?.wardName ?? ""}। `;
  return { trace: ["ask_photo"], stage: "photo", expect: "photo", reply: dupNote + hi.askPhoto };
}

function takePhoto(s: State): Update {
  const photo = s.input?.type === "photo" ? s.input.photo : null;
  return { trace: [photo ? "take_photo" : "take_photo:skip"], photo };
}

function askConfirm(s: State): Update {
  const retry = s.stage === "confirm" ? `${hi.didNotCatch} ` : "";
  return { trace: ["ask_confirm"], stage: "confirm", expect: "yesno", reply: retry + hi.confirm(CATEGORY_HI[s.category!], s.area?.wardName ?? "चुनी गई जगह") };
}

async function fileComplaint(s: State): Promise<Update> {
  const parts = [s.issue];
  if (s.duration) parts.push(`अवधि: ${s.duration}`);
  if (s.detail) parts.push(`विवरण: ${s.detail}`);
  const res = await createOrMerge({
    category: s.category!,
    transcript: [s.issue, s.duration, s.detail, s.landmark].filter(Boolean).join(" | "),
    description: parts.join("। "),
    landmark: s.landmark ?? undefined,
    lat: s.location!.lat,
    lng: s.location!.lng,
    photo: s.photo ?? undefined,
    consent: true,
    citizenId: s.citizenId,
  });
  const base = res.merged ? hi.merged(res.complaint.id, res.complaint.reportCount) : hi.filed(res.complaint.id);
  const reply = `${base} ${s.citizenId ? hi.linkedNote : hi.anonymousNote}`;
  return {
    trace: [res.merged ? `file_complaint:merged ${res.complaint.id}` : `file_complaint:${res.complaint.id}`],
    stage: "done", expect: "done", complaint: { ...res.complaint, photo: null }, merged: res.merged, photo: null, reply,
  };
}

async function statusLookup(s: State): Promise<Update> {
  const id = resolveId(s.issue);
  const c = id ? await getComplaint(id, false) : null;
  return {
    ...RESET,
    trace: [c ? `status_lookup:${c.id}` : "status_lookup:not_found"],
    stage: "issue", expect: "text", complaint: c,
    reply: c ? `${statusSentence(c)} कोई और समस्या हो तो बताइए।` : `${hi.notFound} ${hi.askStatusId}`,
  };
}

function restart(): Update {
  return { ...RESET, trace: ["restart"], stage: "issue", expect: "text", reply: hi.restart };
}

function reask(s: State): Update {
  const map: Record<Stage, string> = {
    start: hi.greet, issue: hi.greet, category: hi.askCategory, followup: s.questions[s.qIndex]?.question ?? hi.greet,
    location: hi.askLocation, photo: hi.askPhoto, confirm: hi.didNotCatch, done: hi.greet,
  };
  return { trace: ["reask"], reply: map[s.stage] };
}

/* ───────────────────────── routing ───────────────────────── */

function routeTurn(s: State): string {
  const t = s.input?.type;
  if (t === "start" || s.stage === "start") return "greet";
  switch (s.stage) {
    case "issue":
    case "done":
      return t === "text" && textOf(s) ? "understand" : "reask";
    case "category":
      return t === "category" || t === "text" ? "take_category" : "reask";
    case "followup":
      return t === "text" && textOf(s) ? "take_answer" : "reask";
    case "location":
      return t === "location" ? "resolve_area" : "reask";
    case "photo":
      if (t === "photo") return "take_photo";
      return t === "text" && isSkip(textOf(s)) ? "take_photo" : "reask";
    case "confirm":
      if (t !== "text") return "reask";
      if (isYes(textOf(s))) return "file_complaint";
      if (isNo(textOf(s))) return "restart";
      return "ask_confirm";
    default:
      return "reask";
  }
}

const afterUnderstand = (s: State) =>
  s.trace[s.trace.length - 1]?.startsWith("understand → status") ? "status_lookup" : s.category ? "plan_followups" : "ask_category";
const afterCategory = (s: State) => (s.category ? "plan_followups" : "ask_category");
const afterPlan = (s: State) => (s.questions.length ? "ask_followup" : "ask_location");
const afterAnswer = (s: State) => (s.qIndex < s.questions.length ? "ask_followup" : "ask_location");

export const graph = new StateGraph(AgentState)
  .addNode("greet", greet)
  .addNode("understand", understand)
  .addNode("ask_category", askCategory)
  .addNode("take_category", takeCategory)
  .addNode("plan_followups", planFollowUps)
  .addNode("ask_followup", askFollowUp)
  .addNode("take_answer", takeAnswer)
  .addNode("ask_location", askLocation)
  .addNode("resolve_area", resolveArea)
  .addNode("check_duplicate", checkDuplicate)
  .addNode("ask_photo", askPhoto)
  .addNode("take_photo", takePhoto)
  .addNode("ask_confirm", askConfirm)
  .addNode("file_complaint", fileComplaint)
  .addNode("status_lookup", statusLookup)
  .addNode("restart", restart)
  .addNode("reask", reask)
  .addConditionalEdges(START, routeTurn, [
    "greet", "understand", "reask", "take_category", "take_answer", "resolve_area", "take_photo", "file_complaint", "restart", "ask_confirm",
  ])
  .addConditionalEdges("understand", afterUnderstand, ["status_lookup", "plan_followups", "ask_category"])
  .addConditionalEdges("take_category", afterCategory, ["plan_followups", "ask_category"])
  .addConditionalEdges("plan_followups", afterPlan, ["ask_followup", "ask_location"])
  .addConditionalEdges("take_answer", afterAnswer, ["ask_followup", "ask_location"])
  .addEdge("resolve_area", "check_duplicate")
  .addEdge("check_duplicate", "ask_photo")
  .addEdge("take_photo", "ask_confirm")
  .addEdge("greet", END)
  .addEdge("ask_category", END)
  .addEdge("ask_followup", END)
  .addEdge("ask_location", END)
  .addEdge("ask_photo", END)
  .addEdge("ask_confirm", END)
  .addEdge("file_complaint", END)
  .addEdge("status_lookup", END)
  .addEdge("restart", END)
  .addEdge("reask", END)
  .compile();
