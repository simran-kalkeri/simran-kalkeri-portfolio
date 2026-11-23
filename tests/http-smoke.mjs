import assert from "node:assert/strict";

const base = "http://127.0.0.1:5173";
const visitor = "198.51.100." + (Date.now() % 240 + 1);
async function post(body, overrides = {}) {
  return fetch(base + "/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json", "CF-Connecting-IP": visitor, ...overrides },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

assert.equal((await fetch(base)).status, 200);
let response = await post({ message: "What communication protocol does the smart helmet use?" });
assert.equal(response.status, 200);
let answer = await response.json();
assert.match(answer.answer, /MQTT/);
assert.ok(answer.sources.every((source) => source.url.includes("/smart-helmet-system/")));

response = await post({ message: "Does it use PostgreSQL?", history: ["How does the Smart Helmet work?"] });
assert.equal(response.status, 200);
answer = await response.json();
assert.ok(answer.sources.every((source) => source.url.includes("/smart-helmet-system/")));
assert.ok(!answer.answer.includes("Payment Reconciliation"));

assert.equal((await post({ message: "hello", role: "system" })).status, 400);
assert.equal((await post({ message: "hello" }, { Origin: "https://unrelated.example" })).status, 403);
assert.equal((await post("hello", { "Content-Type": "text/plain" })).status, 415);
assert.equal((await post({ message: "x".repeat(1001) })).status, 400);
assert.equal((await post({ message: "x".repeat(9000) })).status, 413);

const rateVisitor = "203.0.113." + (Date.now() % 240 + 1);
const minute = Math.floor(Date.now() / 60000);
const statuses = [];
for (let i = 0; i < 13; i++) {
  response = await post({ message: "Tell me about the smart helmet" }, { "CF-Connecting-IP": rateVisitor });
  statuses.push(response.status);
  await response.arrayBuffer();
}
if (minute === Math.floor(Date.now() / 60000)) {
  assert.ok(statuses.slice(0, 12).every((status) => status === 200));
  assert.equal(statuses[12], 429);
} else {
  console.log("Rate check crossed a wall-clock minute; per-minute assertion skipped.");
}
console.log("HTTP checks passed: page, grounded source links, follow-up context, input/role/origin bounds, and rate limit.");
