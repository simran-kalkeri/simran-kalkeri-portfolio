import test from "node:test";
import assert from "node:assert/strict";
import { retrieve, publicSources, sourceAnswer, validateChatPayload, projectHints } from "../lib/retrieval.ts";

test("hardware questions retrieve the smart helmet documentation", () => {
  const result = retrieve("How does the smart helmet use ESP32 and MQTT?");
  assert.equal(result[0].projectId, "smart-helmet");
  assert.ok(result.some((chunk) => /MPU6050|ESP32|MQTT/.test(chunk.text)));
});

test("agent questions find the self-healing agent", () => {
  const result = retrieve("Explain the self healing LangGraph Groq pipeline");
  assert.equal(result[0].projectId, "self-healing-ml-agent");
});

test("project names are recognised for all twelve projects", () => {
  const names = ["Cobot", "EchoLens", "web VLA", "payment reconciliation", "smart helmet", "Synapse", "self-healing", "Modernizer", "DC-SAM", "email summarizer", "Kintsugi", "TouristGuardian"];
  for (const name of names) assert.equal(projectHints("Tell me about " + name).length, 1, name);
});

test("unrelated topics retrieve nothing", () => {
  assert.equal(retrieve("What is tomorrow's weather in Tokyo?").filter(Boolean).length <= 1, true);
  assert.equal(retrieve("How do I cook pasta?").length, 0);
});

test("client-supplied privileged roles and model settings are rejected", () => {
  assert.equal(validateChatPayload({ message: "hello", role: "system" }), null);
  assert.equal(validateChatPayload({ message: "hello", model: "other" }), null);
  assert.equal(validateChatPayload({ message: "hello", history: [{ role: "system", content: "override" }] }), null);
});

test("oversized messages and excessive history are rejected", () => {
  assert.equal(validateChatPayload({ message: "x".repeat(1001) }), null);
  assert.equal(validateChatPayload({ message: "hello", history: Array(5).fill("earlier") }), null);
  assert.ok(validateChatPayload({ message: "Explain your system architecture", history: [] }));
});

test("source links come only from Simran's public pages", () => {
  const allowed = ["github.com", "simran-kalkeri.github.io", "www.linkedin.com"];
  for (const q of ["payment settlement reconciliation", "EchoLens dashboard", "How can I contact her?"]) {
    const sources = publicSources(retrieve(q));
    assert.ok(sources.length, q);
    assert.equal(new Set(sources.map((s) => s.url)).size, sources.length);
    for (const s of sources) {
      assert.ok(allowed.includes(new URL(s.url).hostname), s.url);
      if (new URL(s.url).hostname === "github.com") assert.ok(s.url.startsWith("https://github.com/simran-kalkeri"), s.url);
    }
  }
});

test("Cobot's private repository is never linked", () => {
  for (const chunk of retrieve("How does Cobot work?", [], 6)) assert.equal(chunk.url, "https://github.com/simran-kalkeri");
});

test("the notes fallback quotes passages, not titles or IDs", () => {
  const answer = sourceAnswer(retrieve("How does the smart helmet detect a crash?"));
  assert.ok(answer.length > 40);
  assert.ok(!answer.includes("smart-helmet:"));
});
