/**
 * Jedna „runda” RAG: pytanie → wyszukiwanie wektorowe → kontekst + odpowiedź demonstracyjna.
 * (Bez wywołania LLM — pokazuje, co poszłoby do modelu i jak skorzystać z trafień.)
 */

import { searchRagByText } from "./db.mjs";
import { formatContextForPrompt } from "./overview.mjs";

function synthesizeAnswerForDemo(question, retrieved) {
  if (!retrieved.length) {
    return [
      "W bazie nie ma fragmentów semantycznie bliskich temu pytaniu.",
      "",
      "Możesz: uruchomić `npm run demo`, dodać treść przez POST /rag/ingest albo zadać pytanie bliższe tematom w korpusie (zwroty, dostawa, gwarancja w szablonie demo).",
    ].join("\n");
  }

  const top = retrieved[0];
  const lines = [
    `Pytanie: „${question}”`,
    "",
    `Najlepsze trafienie: źródło „${top.source}” (distance = ${top.distance.toFixed(4)} — im mniejsza wartość, tym bliżej znaczeniowo).`,
    "",
    `Najbardziej pasujący fragment z dokumentacji:`,
    `„${top.content}”`,
  ];

  if (retrieved.length > 1) {
    lines.push("", "Kolejne trafienia (skrót):");
    for (let i = 1; i < retrieved.length; i++) {
      const h = retrieved[i];
      const short =
        h.content.length > 120 ? `${h.content.slice(0, 120)}…` : h.content;
      lines.push(`  ${i + 1}. [${h.source}] ${short}`);
    }
  }

  lines.push(
    "",
    "— — —",
    "W prawdziwej aplikacji: powyższe trafienia + pytanie trafiają jako kontekst do API modelu (ChatGPT, Claude, lokalny Ollama itd.).",
    "Model odpowiada naturalnym językiem; możesz w promptcie wymusić cytowanie `source` przy każdej informacji.",
  );

  return lines.join("\n");
}

/**
 * @param {string} question
 * @param {number} topK
 */
export async function runRagAsk(question, topK = 4) {
  const hits = await searchRagByText(question, topK);
  const retrieved = hits.map((h) => ({
    id: h.id,
    source: h.source,
    content: h.content,
    distance: Number(h.distance),
  }));

  const contextForLlm = formatContextForPrompt({
    retrievedChunks: retrieved.map(({ source, content }) => ({ source, content })),
    brief: null,
    turns: null,
  });

  const answerDemo = synthesizeAnswerForDemo(question, retrieved);

  return {
    question,
    topK,
    retrieved,
    /** Tekst do wklejenia w system/user message przed wywołaniem LLM */
    contextForLlm,
    /** Odpowiedź bez LLM — pokazuje sens RAG na surowych trafieniach */
    answerDemo,
  };
}
