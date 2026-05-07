function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderOverviewHtml({ rag_chunks, sessions }) {
  const chunkCount = rag_chunks?.length ?? 0;
  const sessionCount = sessions?.length ?? 0;

  const chunkBlocks =
    chunkCount === 0
      ? `<p class="empty">Brak rekordów w <code>rag_chunks</code> — uruchom <code>npm run demo</code> (przy działającym <code>docker compose</code>).</p>`
      : rag_chunks
          .map(
            (c) => `
    <article class="card">
      <header><span class="badge">id ${escapeHtml(c.id)}</span> <code>${escapeHtml(c.source)}</code></header>
      <p class="meta">${escapeHtml(c.content_chars)} znaków · embedding: <code class="emb">${escapeHtml(c.embedding_preview)}</code></p>
      <p class="content">${escapeHtml(c.content)}</p>
    </article>`,
          )
          .join("");

  const sessionBlocks =
    sessionCount === 0
      ? `<p class="empty">Brak tur w <code>session_turns</code>.</p>`
      : sessions
          .map((s) => {
            const turnsHtml =
              s.turns?.length > 0
                ? `<ul>${s.turns
                    .map(
                      (t) =>
                        `<li><strong>${escapeHtml(t.role)}</strong> [${escapeHtml(t.turn_index)}]: ${escapeHtml(t.content)}</li>`,
                    )
                    .join("")}</ul>`
                : "<p>(brak tur)</p>";
            return `
    <article class="card session">
      <header><code>${escapeHtml(s.meeting_id)}</code></header>
      <p class="meta">${escapeHtml(s.turn_count)} tur · ${escapeHtml(s.first_turn_at)} — ${escapeHtml(s.last_turn_at)}</p>
      ${turnsHtml}
    </article>`;
          })
          .join("");

  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RAG test — podgląd bazy</title>
  <style>
    :root { font-family: system-ui, Segoe UI, sans-serif; background: #0f1419; color: #e7ecf1; }
    body { max-width: 900px; margin: 0 auto; padding: 1.25rem; line-height: 1.45; }
    h1 { font-size: 1.35rem; margin-top: 0; }
    h2 { font-size: 1.05rem; margin: 1.75rem 0 0.6rem; color: #8ab4d4; border-bottom: 1px solid #2a3440; padding-bottom: 0.35rem; }
    .stats { color: #9aa7b4; margin-bottom: 1rem; }
    .card { background: #192028; border: 1px solid #2a3440; border-radius: 8px; padding: 0.9rem 1rem; margin: 0.65rem 0; }
    .card header { margin-bottom: 0.4rem; }
    .badge { background: #2d3d4d; padding: 0.15rem 0.45rem; border-radius: 4px; font-size: 0.8rem; }
    .meta { font-size: 0.85rem; color: #9aa7b4; margin: 0.35rem 0; }
    .emb { font-size: 0.72rem; word-break: break-all; color: #c9b87c; }
    .content { margin: 0.5rem 0 0; white-space: pre-wrap; }
    .empty { padding: 0.75rem; background: #251c1c; border: 1px dashed #553333; border-radius: 6px; color: #e8b4b4; }
    code { font-family: ui-monospace, Consolas, monospace; font-size: 0.88em; }
    ul { margin: 0.4rem 0 0; padding-left: 1.2rem; }
    .links { margin-top: 1.25rem; font-size: 0.9rem; color: #9aa7b4; }
    .links a { color: #8ab4d4; }
  </style>
</head>
<body>
  <nav style="margin-bottom:1rem;font-size:0.95rem"><a href="/rag/try">Zapytanie RAG</a> · <a href="/rag/overview">Podgląd bazy</a></nav>
  <h1>Podgląd RAG (Postgres + pgvector)</h1>
  <p class="stats">W bazie: <strong>${chunkCount}</strong> chunków · <strong>${sessionCount}</strong> sesji z turami</p>

  <h2>rag_chunks</h2>
  ${chunkBlocks}

  <h2>session_turns</h2>
  ${sessionBlocks}

  <p class="links">Surowy JSON: <a href="/rag/overview?format=json">/rag/overview?format=json</a> · odśwież tę stronę po <code>npm run demo</code></p>
</body>
</html>`;
}
