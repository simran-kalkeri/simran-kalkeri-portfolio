// Static GitHub Pages build of the portfolio.
// GitHub Pages cannot run the /api/chat server route or hold the Groq key, so the project guide runs
// in notes-only mode here: the same guardrails and retrieval, answering by quoting the knowledge docs.
import { createRoot } from "react-dom/client";
import "../app/globals.css";
import Page from "../app/page.tsx";
import { notesAnswer } from "../lib/guide.ts";
import { validateChatPayload } from "../lib/retrieval.ts";

const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.endsWith("/api/chat")) return realFetch(input, init);
  const payload = validateChatPayload(JSON.parse(String(init?.body ?? "{}")));
  if (!payload) return Response.json({ error: "Please send a question of 1-1,000 characters." }, { status: 400 });
  // A short pause so the typing indicator shows, as it would with a server.
  await new Promise((resolve) => setTimeout(resolve, 450));
  return Response.json(notesAnswer(payload.message, payload.history));
};

createRoot(document.getElementById("root")!).render(<Page />);
