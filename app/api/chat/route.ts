import { env } from "cloudflare:workers";
import { validateChatPayload } from "../../../lib/retrieval";
import { SYSTEM_PROMPT } from "../../../lib/guardrails";
import { preflight, generate } from "../../../lib/guide";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const SITE_ORIGIN = "https://simran-kalkeri-portfolio-1123.activeskink129.chatgpt.site";
const localLimits = new Map<string, { count: number; expires: number }>();

function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: HEADERS });
}

async function readBounded(request: Request) {
  if (!request.body) throw new Error("empty");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 8192) { await reader.cancel(); throw new Error("large"); }
      chunks.push(part.value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function consume(db: D1Database, bucket: string, limit: number, amount: number, expires: number) {
  const row = await db.prepare(
    "INSERT INTO chat_limits (bucket, used, expires_at) VALUES (?, ?, ?) ON CONFLICT(bucket) DO UPDATE SET used = used + excluded.used WHERE used + excluded.used <= ? RETURNING used"
  ).bind(bucket, amount, expires, limit).first<{ used: number }>();
  return Boolean(row && row.used <= limit);
}

function localRate(key: string) {
  const now = Date.now();
  for (const [id, state] of localLimits) if (state.expires < now) localLimits.delete(id);
  if (localLimits.size > 2000) return false;
  const state = localLimits.get(key) ?? { count: 0, expires: now + 60_000 };
  state.count++;
  localLimits.set(key, state);
  return state.count <= 12;
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const requestOrigin = new URL(request.url).origin;
  if (origin && origin !== requestOrigin && origin !== SITE_ORIGIN) return json({ error: "This request is not allowed." }, 403);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json({ error: "Use a JSON message." }, 415);
  let payload;
  try { payload = validateChatPayload(await readBounded(request)); }
  catch (error) { return json({ error: "That message is too large or isn’t valid." }, error instanceof Error && error.message === "large" ? 413 : 400); }
  if (!payload) return json({ error: "Please send a question of 1–1,000 characters." }, 400);
  const now = Date.now();
  const address = request.headers.get("cf-connecting-ip") ?? "local-preview";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(address + new Date(now).toISOString().slice(0, 10)));
  const visitor = Array.from(new Uint8Array(digest)).slice(0, 12).map((n) => n.toString(16).padStart(2, "0")).join("");
  const db = env.DB;
  try {
    const allowed = db
      ? (await consume(db, "global-minute:" + Math.floor(now / 60_000), 120, 1, now + 120_000)) && (await consume(db, "minute:" + visitor + ":" + Math.floor(now / 60_000), 12, 1, now + 120_000))
      : localRate(visitor);
    if (!allowed) return json({ error: "A few too many questions. Please try again in a minute." }, 429);
    if (db) await db.prepare("DELETE FROM chat_limits WHERE bucket IN (SELECT bucket FROM chat_limits WHERE expires_at < ? LIMIT 50)").bind(now).run();
  } catch { return json({ error: "The project guide is temporarily unavailable. You can still browse the projects below." }, 503); }

  // Layers 1-2 (input screen, relevance gate) and layers 3-4 (model, output check) live in lib/guide.ts,
  // shared with the local preview. This route adds origin checks, rate limits and the daily budget.
  const pre = preflight(payload.message, payload.history);
  if ("reply" in pre) return json(pre.reply);
  const { chunks, fallback } = pre;
  if (!env.GROQ_API_KEY || !db) return json(fallback);

  const reservation = new TextEncoder().encode(SYSTEM_PROMPT + JSON.stringify(chunks)).byteLength + 800;
  try {
    const day = new Date(now).toISOString().slice(0, 10);
    const burstAllowed = await consume(db, "groq-burst:" + Math.floor(now / 15_000), 4, 1, now + 60_000);
    if (!burstAllowed) return json(fallback);
    const requestsAllowed = await consume(db, "groq-calls:" + day, 100, 1, now + 172_800_000);
    const tokensAllowed = await consume(db, "groq-budget:" + day, 150_000, reservation, now + 172_800_000);
    if (!requestsAllowed || !tokensAllowed) return json(fallback);
    const answer = await generate(payload.message, payload.history, chunks, env.GROQ_API_KEY, env.GROQ_MODEL || undefined);
    return json(answer ?? fallback);
  } catch { return json(fallback); }
}
