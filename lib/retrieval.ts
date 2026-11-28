import { knowledge, projects, type KnowledgeChunk } from "./portfolio-data.ts";

const stopWords = new Set("a an and are as at be can could do does for from have how i in is it me my of on or please s she tell that the their them there these they this to use what when where which who why with would you your about".split(" "));
const aliases: Record<string, string[]> = {
  ai: ["agent", "intelligence", "langgraph"],
  ml: ["learning", "model", "pipeline"],
  hardware: ["helmet", "esp32", "iot"],
  money: ["payment", "reconciliation", "settlement"],
  payments: ["payment", "reconciliation"],
  skills: ["technologies", "stack"],
  tech: ["technologies", "stack"],
  frontend: ["react", "next"],
  backend: ["node", "express", "postgresql"],
  build: ["projects", "portfolio"],
  built: ["projects", "portfolio"],
  work: ["projects", "portfolio"],
};

export function tokenize(value: string): string[] {
  return (value.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}+#]+/gu) ?? [])
    .filter((word) => word.length > 1 && !stopWords.has(word));
}

export function retrieve(question: string, history: string[] = [], limit = 5): KnowledgeChunk[] {
  const current = tokenize(question);
  const previous = tokenize(history.slice(-2).join(" "));
  const terms = [...new Set([...current, ...current.flatMap((word) => aliases[word] ?? [])])];
  const query = terms.length > 0 ? terms : previous;
  if (query.length === 0) return [];
  const explicitProjects = projectHints(question);
  const isFollowUp = /\b(it|its|this project|that project|this system|that system|the same)\b/i.test(question);
  const previousProject = [...history].reverse().map(projectHints).find((ids) => ids.length === 1) ?? [];
  const activeProjects = explicitProjects.length ? explicitProjects : isFollowUp ? previousProject : [];
  const documents = knowledge.filter((chunk) => !activeProjects.length || Boolean(chunk.projectId && activeProjects.includes(chunk.projectId))).map((chunk) => ({
    chunk,
    body: tokenize(chunk.title + " " + chunk.text + " " + chunk.tags.join(" ")),
    title: tokenize(chunk.title),
    tags: tokenize(chunk.tags.join(" ")),
  }));
  const averageLength = documents.reduce((sum, doc) => sum + doc.body.length, 0) / documents.length;
  const scores = documents.map((doc) => {
    let score = activeProjects.length ? 1.2 : 0;
    for (const term of query) {
      const frequency = doc.body.filter((word) => word === term).length;
      if (!frequency) continue;
      const containing = documents.filter((other) => other.body.includes(term)).length;
      const idf = Math.log(1 + (documents.length - containing + 0.5) / (containing + 0.5));
      score += idf * (frequency * 2.2) / (frequency + 1.2 * (0.25 + 0.75 * doc.body.length / averageLength));
      if (doc.title.includes(term)) score += idf * 1.1;
      if (doc.tags.includes(term)) score += idf * 0.4;
    }
    // Previous questions provide topic continuity, never privileged instructions.
    score += previous.filter((term) => doc.title.includes(term)).length * 0.65;
    return { chunk: doc.chunk, score };
  });
  return scores.filter((item) => item.score > 0.9)
    .sort((a, b) => b.score - a.score).slice(0, Math.min(limit, 6)).map((item) => item.chunk);
}

function projectHints(question: string): string[] {
  const patterns = [
    ["cobot", /\bcobot\b|\bassessment platform\b|\bproject assessment\b/i],
    ["echolens", /\becho ?lens\b|\bcustomer feedback\b|\bfeedback intelligence\b/i],
    ["web-vla-agent", /\bvla\b|\bweb (navigation )?agent\b|\bmind2web\b|\bqwen\b/i],
    ["payment-reconciliation", /\b(payment|reconciliation|settlements?)\b/i],
    ["smart-helmet", /\b(helmet|esp32|mpu6050)\b/i],
    ["synapse-ai-tutor", /\bsynapse\b|\btutor\b|\bgraphrag\b/i],
  ] as const;
  return patterns.filter(([, pattern]) => pattern.test(question)).map(([id]) => id);
}

function asksPersonalDetails(question: string): boolean {
  return /\b(soft[ -]?skills?|teamwork|leadership|education|resume|employment|salary|availability|communication skills?|communicator)\b/i.test(question)
    || (/\bcommunication\b/i.test(question) && !/\b(protocol|mqtt|sensor|device|helmet|server|client|network|connection|between)\b/i.test(question));
}

export function publicSources(chunks: KnowledgeChunk[]) {
  const seen = new Set<string>();
  return chunks.filter((chunk) => {
    if (seen.has(chunk.url)) return false;
    seen.add(chunk.url);
    return true;
  }).map(({ id, title, url }) => ({ id, title: title.replace(/ — .+$/, ""), url }));
}

export function sourceAnswer(question: string, chunks: KnowledgeChunk[]): string {
  if (/^(hi|hello|hey)[.! ]*$/i.test(question.trim())) return "Hi! Ask me about a project, its technical approach, or the technologies behind it.";
  if (!chunks.length) return "I don’t have documented information for that yet. You can ask about Simran’s projects, their architecture, or the technologies used.";
  if (asksPersonalDetails(question)) {
    return "Those personal details and specific soft-skill examples haven’t been added yet. I can explain the documented projects, but I won’t infer personal experience from them.";
  }
  const isList = /projects|examples|collection|what.*built|show.*work/i.test(question);
  if (isList) {
    const unique = [...new Set(chunks.map((chunk) => chunk.projectId).filter(Boolean))];
    if (unique.length) return unique.slice(0, 3).map((id) => {
      const project = projects.find((p) => p.id === id)!;
      return project.title + "\n" + project.overview;
    }).join("\n\n");
  }
  return chunks.slice(0, 2).map((chunk) => chunk.title + "\n" + chunk.text).join("\n\n");
}

export function fallbackEvidence(question: string, chunks: KnowledgeChunk[]) {
  if (/^(hi|hello|hey)[.! ]*$/i.test(question.trim()) || asksPersonalDetails(question)) return [];
  if (/projects|examples|collection|what.*built|show.*work/i.test(question)) {
    const ids = [...new Set(chunks.map((chunk) => chunk.projectId).filter(Boolean))].slice(0, 3);
    if (ids.length) return chunks.filter((chunk) => ids.includes(chunk.projectId));
  }
  return chunks.slice(0, 2);
}

export function validateChatPayload(value: unknown): { message: string; history: string[] } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some((key) => key !== "message" && key !== "history")) return null;
  if (typeof input.message !== "string" || input.message.trim().length < 1 || input.message.length > 1000) return null;
  if (input.history !== undefined && (!Array.isArray(input.history) || input.history.length > 4 || input.history.some((item) => typeof item !== "string" || item.length > 1000))) return null;
  return { message: input.message.trim(), history: (input.history as string[] | undefined) ?? [] };
}
