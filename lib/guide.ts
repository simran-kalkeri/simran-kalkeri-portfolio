// The project guide's answer pipeline, shared by the chat route and the local preview.
// The route adds transport concerns (origin checks, rate limits, daily budget) around these two steps.
import type { KnowledgeChunk } from "./portfolio-data.ts";
import { retrieveScored, publicSources, sourceAnswer, projectHints } from "./retrieval.ts";
import { docChunks } from "./knowledge.generated.ts";
import { screenInput, mentionsPortfolio, checkAnswer, REPLIES, SYSTEM_PROMPT, ANSWER_SCHEMA } from "./guardrails.ts";

/** Below this relevance score no passage is close enough to answer from, so the model is not called. */
export const MIN_RELEVANCE = 2.5;
/** Passages sent to the model. Fewer passages keep requests small under Groq's rate limits. */
const MAX_EVIDENCE = 4;

export type GuideReply = {
  answer: string;
  sources: { id: string; title: string; url: string }[];
  mode: "guard" | "ai" | "sources";
  reason?: string;
  notice?: string;
};

const guard = (reason: keyof typeof REPLIES): GuideReply => ({ answer: REPLIES[reason], sources: [], mode: "guard", reason });

/** Questions about the confidential Havells internship that the notes cannot answer get a confidentiality reply. */
const CONFIDENTIAL = /\bhavells\b|\bappliance command\b|\boffline appliance\b/i;
const notCoveredFor = (message: string): GuideReply => guard(CONFIDENTIAL.test(message) ? "confidential" : "notCovered");

export type Preflight = { reply: GuideReply } | { chunks: KnowledgeChunk[]; fallback: GuideReply };

/**
 * Layers 1 and 2: input screen and relevance gate. Either a final reply, or the passages to answer from
 * plus the reply to use if the model is unavailable.
 */
export function preflight(message: string, history: string[]): Preflight {
  const screen = screenInput(message);
  if (screen.action === "reply") return { reply: guard(screen.reason) };
  const chunks = retrieveScored(message, history)
    .filter((item) => item.score >= MIN_RELEVANCE)
    .map((item) => item.chunk)
    .slice(0, MAX_EVIDENCE);
  if (!chunks.length) return { reply: CONFIDENTIAL.test(message) || mentionsPortfolio(message) ? notCoveredFor(message) : guard("outOfScope") };
  // Without the model there is no scope judgement, so passages are quoted only when the visitor
  // named one of Simran's projects. Anything else gets a "busy" reply instead of a loosely related passage.
  const named = projectHints(message);
  const fromNamed = chunks.filter((chunk) => chunk.projectId && named.includes(chunk.projectId));
  const fallback: GuideReply = fromNamed.length
    ? { answer: sourceAnswer(fromNamed), sources: publicSources(fromNamed.slice(0, 2)), mode: "sources" }
    : CONFIDENTIAL.test(message) ? guard("confidential") : guard("busy");
  return { chunks, fallback };
}

/** Relevance needed to quote a passage for a question that names no project (notes-only mode). */
const NOTES_MIN_RELEVANCE = 6;

/** Broad questions about Simran and the About section that answers each (notes-only mode). */
const GENERAL_QUESTIONS: [RegExp, string][] = [
  [/\b(who is|who's|tell me about|about|introduce)\s+(simran|her|yourself|you)\b|^\s*who are you\b/i, "about-me:who-simran-is"],
  [/\bwhat (do you|does she|does simran)\s+(build|make|do|work on)\b|\bwhat kind of (work|projects)\b/i, "about-me:what-simran-builds"],
  [/\b(internships?|work experience|experience)\b/i, "about-me:experience"],
];

/**
 * Notes-only answers, used where no language model is available (the static GitHub Pages build).
 * Same input screen and relevance gate; instead of a written answer it quotes the best passages,
 * but only when the visitor named a project, or clearly asked about Simran and the match is strong.
 */
export function notesAnswer(message: string, history: string[]): GuideReply {
  const pre = preflight(message, history);
  if ("reply" in pre) return pre.reply;
  if (pre.fallback.mode === "sources") return pre.fallback;
  if (CONFIDENTIAL.test(message)) return guard("confidential");
  // Broad questions about Simran go straight to the matching About section.
  for (const [pattern, id] of GENERAL_QUESTIONS) {
    const chunk = pattern.test(message) ? docChunks.find((c) => c.id === id) : undefined;
    if (chunk) return { answer: sourceAnswer([chunk]), sources: publicSources([chunk]), mode: "sources" };
  }
  const top = retrieveScored(message, history, 2).filter((item) => item.score >= NOTES_MIN_RELEVANCE);
  if (top.length && mentionsPortfolio(message)) {
    const chunks = top.map((item) => item.chunk);
    return { answer: sourceAnswer(chunks), sources: publicSources(chunks), mode: "sources" };
  }
  return mentionsPortfolio(message) ? guard("notCovered") : guard("outOfScope");
}

/**
 * Layers 3 and 4: ask the model, then check its answer. Returns null when the model is unavailable,
 * so the caller can use the fallback.
 */
export async function generate(
  message: string,
  history: string[],
  chunks: KnowledgeChunk[],
  apiKey: string,
  model = "openai/gpt-oss-20b",
): Promise<GuideReply | null> {
  const evidence = chunks.map((chunk) => ({ id: chunk.id, title: chunk.title, text: chunk.text }));
  const body = JSON.stringify({
    model,
    temperature: 0.1,
    reasoning_effort: "low",
    max_completion_tokens: 800,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: JSON.stringify({ question: message, previousVisitorQuestions: history, evidence }) },
    ],
    response_format: { type: "json_schema", json_schema: { name: "portfolio_answer", strict: true, schema: ANSWER_SCHEMA } },
  });
  const call = () => fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Authorization": "Bearer " + apiKey, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(12_000),
    body,
  });
  try {
    let response = await call();
    if (response.status === 429) {
      // One short retry when Groq asks us to slow down; longer waits fall back.
      const wait = Math.min(Number(response.headers.get("retry-after")) || 2, 3);
      await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      response = await call();
    }
    if (!response.ok) return null;
    const result = await response.json() as { choices?: { message?: { content?: string } }[] };
    const parsed = JSON.parse(result.choices?.[0]?.message?.content ?? "{}") as { in_scope?: unknown; covered?: unknown; answer?: unknown; citations?: unknown };
    if (parsed.in_scope === false) return guard("outOfScope");
    if (parsed.covered === false) return notCoveredFor(message);
    if (typeof parsed.answer !== "string" || !Array.isArray(parsed.citations)) return null;
    const cited = new Set(parsed.citations.filter((id): id is string => typeof id === "string"));
    const verified = chunks.filter((chunk) => cited.has(chunk.id));
    if (!verified.length || !checkAnswer(parsed.answer).ok) return notCoveredFor(message);
    return { answer: parsed.answer.trim(), sources: publicSources(verified), mode: "ai" };
  } catch {
    return null;
  }
}
