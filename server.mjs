/**
 * API: spotkania + RAG (pgvector).
 * POST /rag/ingest  { source?, content }
 * POST /rag/ask    { question, topK? } — pełna demonstracja RAG (retrieval + kontekst + answerDemo)
 * GET  /rag/try     — formularz w przeglądarce
 *
 * PORT domyślnie 3000; DATABASE_URL jak w docker-compose.
 */

import crypto from "node:crypto";
import express from "express";
import {
  appendMeetingTurn,
  getMeetingSnapshot,
  ingestRagChunk,
  searchRagByText,
  upsertMeetingBrief,
} from "./lib/db.mjs";
import { getOverviewPayload } from "./lib/overview.mjs";
import { renderOverviewHtml } from "./lib/overviewHtml.mjs";
import { runRagAsk } from "./lib/ragAsk.mjs";
import { renderTryHtml } from "./lib/ragTryHtml.mjs";

const ROLES = new Set(["user", "assistant", "system"]);

const app = express();
app.use(express.json());

app.get("/", (_req, res) => {
  res.redirect(302, "/rag/try");
});

app.get("/rag/try", (_req, res) => {
  res.type("html").send(renderTryHtml());
});

app.post("/meetings", async (req, res, next) => {
  try {
    const meetingId =
      typeof req.body.meetingId === "string" && req.body.meetingId.trim()
        ? req.body.meetingId.trim()
        : crypto.randomUUID();

    if (typeof req.body.brief === "string" && req.body.brief.trim()) {
      await upsertMeetingBrief(meetingId, req.body.brief.trim());
    }

    res.status(201).json({ meetingId });
  } catch (e) {
    next(e);
  }
});

app.put("/meetings/:meetingId/brief", async (req, res, next) => {
  try {
    const { meetingId } = req.params;
    const content = req.body?.content;
    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "body.content musi być niepustym stringiem" });
      return;
    }
    await upsertMeetingBrief(meetingId, content.trim());
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.post("/meetings/:meetingId/turns", async (req, res, next) => {
  try {
    const { meetingId } = req.params;
    const { role, content } = req.body ?? {};
    if (!ROLES.has(role)) {
      res.status(400).json({
        error: "role musi być jednym z: user, assistant, system",
      });
      return;
    }
    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "content musi być niepustym stringiem" });
      return;
    }
    await appendMeetingTurn(meetingId, role, content.trim());
    res.status(201).json({ ok: true });
  } catch (e) {
    next(e);
  }
});

app.get("/meetings/:meetingId", async (req, res, next) => {
  try {
    const snap = await getMeetingSnapshot(req.params.meetingId);
    res.json(snap);
  } catch (e) {
    next(e);
  }
});

app.post("/rag/ingest", async (req, res, next) => {
  try {
    const content = req.body?.content;
    const source =
      typeof req.body?.source === "string" ? req.body.source.trim() : "";
    if (typeof content !== "string" || !content.trim()) {
      res.status(400).json({ error: "body.content musi być niepustym stringiem" });
      return;
    }
    const row = await ingestRagChunk(source, content.trim());
    res.status(201).json(row);
  } catch (e) {
    next(e);
  }
});

app.post("/rag/ask", async (req, res, next) => {
  try {
    const question = req.body?.question;
    const topK = Math.min(Math.max(1, Number(req.body?.topK) || 4), 12);
    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "body.question musi być niepustym stringiem" });
      return;
    }
    const payload = await runRagAsk(question.trim(), topK);
    res.json(payload);
  } catch (e) {
    next(e);
  }
});

app.post("/rag/query", async (req, res, next) => {
  try {
    const query = req.body?.query;
    const limit = Number(req.body?.limit) || 5;
    if (typeof query !== "string" || !query.trim()) {
      res.status(400).json({ error: "body.query musi być niepustym stringiem" });
      return;
    }
    const capped = Math.min(Math.max(1, limit), 50);
    const chunks = await searchRagByText(query.trim(), capped);
    res.json({ query: query.trim(), chunks });
  } catch (e) {
    next(e);
  }
});

function wantsOverviewJson(req) {
  if (req.query.format === "json") return true;
  if (req.query.format === "html") return false;
  const a = String(req.headers.accept ?? "");
  if (a.includes("text/html")) return false;
  return a.includes("application/json");
}

app.get("/rag/overview", async (req, res, next) => {
  try {
    const payload = await getOverviewPayload();

    if (wantsOverviewJson(req)) {
      res.json({
        description:
          "Podgląd testowego RAG: rag_chunks (tekst + skrót wektora), session_turns (pełne tury per meeting_id).",
        ...payload,
      });
      return;
    }

    const html = renderOverviewHtml(payload);
    res.type("html").send(html);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "internal_error" });
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(
    `http://localhost:${port}/rag/try — przykład RAG · http://localhost:${port}/rag/overview — baza`,
  );
});
