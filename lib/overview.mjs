/**
 * Raporty / podgląd — co jest w bazie (projekt testowy RAG).
 */

import { pool } from "./pool.mjs";

/** Metadane chunków bez pełnego wektora — tylko skrót literału z pgvector. */
export async function listRagChunksOverview() {
  const { rows } = await pool.query(`
    SELECT
      id,
      source,
      content,
      length(content)::int AS content_chars,
      substring(embedding::text, 1, 64) || '…' AS embedding_preview
    FROM rag_chunks
    ORDER BY id
  `);
  return rows;
}

export async function listSessionsOverview() {
  const { rows } = await pool.query(`
    SELECT
      session_id AS meeting_id,
      COUNT(*)::int AS turn_count,
      MIN(created_at) AS first_turn_at,
      MAX(created_at) AS last_turn_at
    FROM session_turns
    GROUP BY session_id
    ORDER BY last_turn_at DESC
  `);
  return rows;
}

/** Dane pod GET /rag/overview (JSON lub HTML). */
export async function getOverviewPayload() {
  const rag_chunks = await listRagChunksOverview();
  const sessionsSummary = await listSessionsOverview();
  const sessions = await Promise.all(
    sessionsSummary.map(async (s) => ({
      ...s,
      turns: await listTurnsForSession(s.meeting_id),
    })),
  );
  return { rag_chunks, sessions };
}

export async function listTurnsForSession(meetingId) {
  const { rows } = await pool.query(
    `
    SELECT turn_index, role, content, created_at
    FROM session_turns
    WHERE session_id = $1
    ORDER BY turn_index ASC
    `,
    [meetingId],
  );
  return rows;
}

/** Tekst „jak do system promptu” — fragmenty RAG + opcjonalnie brief i tury. */
export function formatContextForPrompt({ retrievedChunks, brief, turns }) {
  const parts = [];

  if (brief?.trim()) {
    parts.push(`[Brief spotkania]\n${brief.trim()}`);
  }

  if (turns?.length) {
    const lines = turns.map((t) => `(${t.role}) ${t.content}`);
    parts.push(`[Historia rozmowy / notatki]\n${lines.join("\n")}`);
  }

  if (retrievedChunks?.length) {
    const lines = retrievedChunks.map(
      (c, i) =>
        `(${i + 1}) source=${c.source} | ${c.content.replace(/\s+/g, " ").trim()}`,
    );
    parts.push(
      `[Fragmenty z bazy wiedzy — dopasowanie semantyczne (top ${retrievedChunks.length})]\n${lines.join("\n")}`,
    );
  }

  return parts.join("\n\n---\n\n");
}
