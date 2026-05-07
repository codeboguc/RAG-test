/**
 * Odczyt stanu bazy — podgląd danych demo / RAG (bez modyfikacji).
 * npm run explore
 */

import {
  getMeetingBrief,
  searchRagByText,
} from "./lib/db.mjs";
import {
  formatContextForPrompt,
  listRagChunksOverview,
  listSessionsOverview,
  listTurnsForSession,
} from "./lib/overview.mjs";
import { pool } from "./lib/pool.mjs";

function hr() {
  console.log("-".repeat(60));
}

async function main() {
  hr();
  console.log("Tabela rag_chunks (treść + skrót wektora z Postgres)");
  hr();
  const chunks = await listRagChunksOverview();
  if (!chunks.length) {
    console.log("(pusto — uruchom: npm run demo)");
  }
  for (const c of chunks) {
    console.log(
      `\nid=${c.id} source=${c.source} (${c.content_chars} znaków)\nembedding: ${c.embedding_preview}`,
    );
    console.log(`content:\n  ${c.content}`);
  }

  hr();
  console.log("Tabela session_turns (agregat)");
  hr();
  const sessions = await listSessionsOverview();
  if (!sessions.length) {
    console.log("(brak tur)");
  }
  for (const s of sessions) {
    console.log(
      `\nmeeting_id=${s.meeting_id}\n  tury: ${s.turn_count}, od ${s.first_turn_at} do ${s.last_turn_at}`,
    );
    const turns = await listTurnsForSession(s.meeting_id);
    for (const t of turns) {
      console.log(`    [${t.turn_index}] ${t.role}: ${t.content}`);
    }
  }

  hr();
  console.log("Przykładowy retrieval (to samo zapytanie co w demo)");
  hr();
  const q = "ile mam czasu żeby oddać zakup do sklepu";
  if (chunks.length) {
    const hits = await searchRagByText(q, 3);
    console.log(`Zapytanie: „${q}”\n`);
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      console.log(
        `#${i + 1} distance=${Number(h.distance).toFixed(4)} | ${h.source}\n   ${h.content}\n`,
      );
    }
    const lastMeet = sessions[0];
    let turns = [];
    let brief = null;
    if (lastMeet) {
      turns = await listTurnsForSession(lastMeet.meeting_id);
      brief = await getMeetingBrief(lastMeet.meeting_id);
    }
    const ctx = formatContextForPrompt({
      retrievedChunks: hits.map((h) => ({ source: h.source, content: h.content })),
      brief,
      turns,
    });
    console.log("Złożony context (jak pod LLM):\n");
    console.log(ctx);
  } else {
    console.log("(pominięto — brak chunków)");
  }

  await pool.end();
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
