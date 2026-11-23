import test from "node:test";
import assert from "node:assert/strict";
import { retrieve, publicSources, sourceAnswer, fallbackEvidence, validateChatPayload } from "../lib/retrieval.ts";

test("hardware questions retrieve actual helmet documentation", () => {
  const result = retrieve("How does the smart helmet use ESP32 and MQTT?");
  assert.equal(result[0].projectId, "smart-helmet");
  assert.ok(result.some((chunk) => /MPU6050|ESP32/.test(chunk.text)));
});

test("AI agent questions surface the documented Groq pipeline", () => {
  const result = retrieve("Explain the self healing LangGraph Groq pipeline");
  assert.equal(result[0].projectId, "self-healing-pipeline");
});

test("a brief follow-up retains the previous project context", () => {
  const result = retrieve("What technologies does it use?", ["How does the Smart Helmet work?"]);
  assert.ok(result.slice(0, 3).some((chunk) => chunk.projectId === "smart-helmet"));
});

test("unrelated topics do not manufacture a source-backed answer", () => {
  const result = retrieve("What is tomorrow's weather in Tokyo?");
  assert.equal(result.length, 0);
  assert.match(sourceAnswer("weather", result), /don’t have documented information/);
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

test("soft-skill questions acknowledge missing personal evidence", () => {
  assert.match(sourceAnswer("Tell me about leadership", retrieve("leadership")), /haven’t been added/);
});

test("source links come only from the approved public knowledge", () => {
  const sources = publicSources(retrieve("payment settlement reconciliation"));
  assert.ok(sources.length);
  assert.equal(new Set(sources.map((source) => source.url)).size, sources.length);
  for (const source of sources) assert.equal(new URL(source.url).hostname, "github.com");
});

test("extractive answers cite only passages actually used", () => {
  const question = "How does the smart helmet work?";
  const evidence = fallbackEvidence(question, retrieve(question));
  assert.ok(evidence.length);
  assert.ok(evidence.every((chunk) => chunk.projectId === "smart-helmet"));
});

test("missing personal facts do not acquire unrelated source citations", () => {
  assert.deepEqual(fallbackEvidence("Tell me about leadership", retrieve("leadership")), []);
});

test("referential follow-ups stay with the active project even when a technology matches another", () => {
  const result = retrieve("Does it use PostgreSQL?", ["How does the Smart Helmet work?"]);
  assert.ok(result.length);
  assert.ok(result.every((chunk) => chunk.projectId === "smart-helmet"));
  assert.ok(result.some((chunk) => /MongoDB/.test(chunk.text)));
});

test("a newly named project overrides the previous topic", () => {
  const result = retrieve("What about the payment reconciliation engine?", ["How does the smart helmet work?"]);
  assert.ok(result.length);
  assert.ok(result.every((chunk) => chunk.projectId === "payment-reconciliation"));
});

test("technical communication questions are not treated as personal soft skills", () => {
  const question = "What communication protocol does the smart helmet use?";
  const result = retrieve(question);
  assert.match(sourceAnswer(question, result), /MQTT/);
  assert.ok(fallbackEvidence(question, result).length);
});
