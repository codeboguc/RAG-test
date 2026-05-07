/**
 * Brief spotkania: rag_chunks.source = meeting:<id>:brief (+ embedding).
 * Wyszukiwanie RAG: cosine distance (pgvector <=>).
 */

import { toSql } from "pgvector";
import { embedText } from "./embed.mjs";
import { pool } from "./pool.mjs";

export { pool } from "./pool.mjs";

export function briefSource(meetingId) {
  return `meeting:${meetingId}:brief`;
}

export async function upsertMeetingBrief(meetingId, content) {
  const source = briefSource(meetingId);
  const embedding = await embedText(content);
  const vec = toSql(embedding);

  const client = await pool.connect();
  try {
    const upd = await client.query(
      `UPDATE rag_chunks SET content = $2, embedding = $3 WHERE source = $1`,
      [source, content, vec],
    );
    if (upd.rowCount === 0) {
      await client.query(
        `INSERT INTO rag_chunks (source, content, embedding) VALUES ($1, $2, $3)`,
        [source, content, vec],
      );
    }
  } finally {
    client.release();
  }
}

export async function getMeetingBrief(meetingId) {
  const { rows } = await pool.query(
    `SELECT content FROM rag_chunks WHERE source = $1`,
    [briefSource(meetingId)],
  );
  return rows[0]?.content ?? null;
}

export async function appendMeetingTurn(meetingId, role, content) {
  await pool.query(
    `
    INSERT INTO session_turns (session_id, turn_index, role, content)
    VALUES (
      $1,
      COALESCE(
        (SELECT MAX(turn_index) + 1 FROM session_turns WHERE session_id = $1),
        0
      ),
      $2,
      $3
    )
    `,
    [meetingId, role, content],
  );
}

export async function listMeetingTurns(meetingId) {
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

export async function getMeetingSnapshot(meetingId) {
  const brief = await getMeetingBrief(meetingId);
  const turns = await listMeetingTurns(meetingId);
  return { meetingId, brief, turns };
}

export async function ingestRagChunk(source, content) {
  const embedding = await embedText(content);
  const vec = toSql(embedding);
  const { rows } = await pool.query(
    `INSERT INTO rag_chunks (source, content, embedding) VALUES ($1, $2, $3)
     RETURNING id, source, content, created_at`,
    [source ?? "", content, vec],
  );
  return rows[0];
}

export async function searchRagByText(queryText, limit = 5) {
  const qEmb = await embedText(queryText);
  const vec = toSql(qEmb);
  const { rows } = await pool.query(
    `
    SELECT id, source, content,
           embedding <=> $1 AS distance
    FROM rag_chunks
    ORDER BY embedding <=> $1
    LIMIT $2
    `,
    [vec, limit],
  );
  return rows;
}
