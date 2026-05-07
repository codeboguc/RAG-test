/**
 * RAG test — czytelny przebieg: tabele, embedding zapytania, retrieval, złożony kontekst.
 *
 * docker compose up -d  →  npm run demo
 * Podgląd bazy po fakcie: npm run explore
 */

import crypto from "node:crypto";
import {
  getMeetingSnapshot,
  pool,
  searchRagByText,
  upsertMeetingBrief,
  ingestRagChunk,
  appendMeetingTurn,
} from "./lib/db.mjs";
import { embedText } from "./lib/embed.mjs";
import {
  formatContextForPrompt,
  listRagChunksOverview,
  listSessionsOverview,
  listTurnsForSession,
} from "./lib/overview.mjs";

function banner(title) {
  const line = "═".repeat(Math.max(title.length + 8, 52));
  console.log(`\n${line}\n  ${title}\n${line}`);
}

async function seedDemoCorpus() {
  await pool.query(`DELETE FROM rag_chunks WHERE source LIKE 'demo-seed-%'`);

  const chunks = [
    ["demo-seed-zwroty", "Zwrot towaru jest możliwy w ciągu 14 dni od zakupu przy paragonie."],
    ["demo-seed-dostawa", "Przesyłki kurierskie docierają zwykle w ciągu dwóch lub trzech dni roboczych."],
    ["demo-seed-gwarancja", "Gwarancja producenta na elektronikę wynosi 24 miesiące od daty sprzedaży."],
  ];

  banner("Krok 1 — seed korpusu (tabela rag_chunks)");
  console.log(
    "Każdy wiersz = tekst + wektor 384-D (MiniLM). Indeks HNSW przyspiesza wyszukiwanie cosinusowego.",
  );

  for (const [source, content] of chunks) {
    const row = await ingestRagChunk(source, content);
    console.log(
      `\n  + id=${row.id} source=${row.source}\n    treść: ${content}\n    (embedding w Postgresie — skrót: npm run explore)`,
    );
  }

  const overview = await listRagChunksOverview();
  console.log(
    `\n  Rekordów rag_chunks w bazie (łącznie, także stare briefy / poprzednie demo): ${overview.length}`,
  );
}

async function main() {
  await seedDemoCorpus();

  const meetingId = crypto.randomUUID();

  banner("Krok 2 — brief spotkania → też rag_chunks");
  const briefText =
    "Brief spotkania: roadmap Q3, dostawy i ryzyka łańcucha dostaw.";
  console.log(
    `session_id / meeting_id = ${meetingId}\nŹródło w DB: meeting:${meetingId}:brief (unikalny wiersz typu „brief”).`,
  );
  await upsertMeetingBrief(meetingId, briefText);
  console.log(`\nZapisano brief:\n  ${briefText}`);

  banner("Krok 3 — notatki ze spotkania (tabela session_turns)");
  console.log(
    "Osobna „pamięć konwersacji” — bez wektorów; kolejność = turn_index.",
  );
  await appendMeetingTurn(
    meetingId,
    "user",
    "Notatka z calla: omówiono SLA dostaw dla kluczowych klientów.",
  );
  const turnsAfter = await listTurnsForSession(meetingId);
  for (const t of turnsAfter) {
    console.log(`\n  [${t.turn_index}] ${t.role}: ${t.content}`);
  }

  const query = "ile mam czasu żeby oddać zakup do sklepu";

  banner("Krok 4 — zapytanie użytkownika → embedding → pgvector");
  const qVec = await embedText(query);
  console.log(`Zapytanie (tekst): „${query}”`);
  console.log(
    `Wektor zapytania: ${qVec.length} wymiarów (cosine po normalizacji MiniLM).`,
  );
  console.log(
    `Pierwsze wartości (podgląd): [${qVec
      .slice(0, 6)
      .map((n) => n.toFixed(4))
      .join(", ")}, …]`,
  );
  console.log(
    "\nSQL (uproszczenie): ORDER BY embedding <=> $wektor_zapytania — mniejsza odległość ⇒ bliżej semantycznie.",
  );

  const hits = await searchRagByText(query, 3);

  banner("Krok 5 — wynik retrieval (top-3)");
  let rank = 1;
  for (const h of hits) {
    const d = Number(h.distance);
    console.log(
      `\n  #${rank} id=${h.id} source=${h.source}\n      distance (<=>) = ${d.toFixed(4)}\n      fragment: ${h.content}`,
    );
    rank += 1;
  }

  const snap = await getMeetingSnapshot(meetingId);

  banner("Krok 6 — złożony CONTEXT (do LLM w pełnym RAG)");
  const block = formatContextForPrompt({
    retrievedChunks: hits.map((h) => ({
      source: h.source,
      content: h.content,
    })),
    brief: snap.brief,
    turns: snap.turns,
  });
  console.log(block);

  banner("Podsumowanie — liczniki");
  const chunkRows = await listRagChunksOverview();
  const sess = await listSessionsOverview();
  console.log(
    `rag_chunks: ${chunkRows.length} wierszy (FAQ seed + brief + ewent. inne)`,
  );
  console.log(`sesje z turami: ${sess.length}`);
  for (const s of sess) {
    console.log(
      `  • ${s.meeting_id.slice(0, 8)}… — ${s.turn_count} tur, ostatnia: ${s.last_turn_at}`,
    );
  }

  console.log(
    "\nPełna lista chunków: npm run explore\nAPI JSON: GET http://localhost:3000/rag/overview (po npm start)",
  );

  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
