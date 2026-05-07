export function renderTryHtml() {
  return `<!DOCTYPE html>
<html lang="pl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>RAG — przykład użycia</title>
  <style>
    :root { font-family: system-ui, Segoe UI, sans-serif; background: #0f1419; color: #e7ecf1; line-height: 1.45; }
    body { max-width: 760px; margin: 0 auto; padding: 1.25rem; }
    nav { margin-bottom: 1.25rem; font-size: 0.95rem; }
    nav a { color: #8ab4d4; margin-right: 1rem; }
    h1 { font-size: 1.35rem; margin-top: 0; }
    p.intro { color: #9aa7b4; }
    label { display: block; margin: 0.5rem 0 0.25rem; }
    textarea { width: 100%; min-height: 4rem; padding: 0.6rem; border-radius: 6px; border: 1px solid #2a3440; background: #192028; color: #e7ecf1; box-sizing: border-box; }
    button { margin-top: 0.6rem; padding: 0.5rem 1rem; border-radius: 6px; border: none; background: #2d6a9f; color: #fff; cursor: pointer; font-size: 1rem; }
    button:hover { background: #3a7fb8; }
    button:disabled { opacity: 0.5; cursor: wait; }
    .out { margin-top: 1.5rem; }
    .out h2 { font-size: 1.05rem; color: #8ab4d4; border-bottom: 1px solid #2a3440; padding-bottom: 0.35rem; }
    pre { background: #192028; border: 1px solid #2a3440; border-radius: 8px; padding: 0.9rem; overflow-x: auto; white-space: pre-wrap; font-size: 0.88rem; }
    .err { color: #f0a8a8; }
    code { font-family: ui-monospace, Consolas, monospace; }
  </style>
</head>
<body>
  <nav>
    <a href="/rag/try">Zapytanie RAG</a>
    <a href="/rag/overview">Podgląd bazy</a>
  </nav>
  <h1>Testowe użycie RAG</h1>
  <p class="intro">
    <strong>Co tu się dzieje:</strong> Twoje pytanie zamieniane jest na wektor (MiniLM), w Postgresie (pgvector) wyszukiwane są
    najbliższe fragmenty dokumentów. Te fragmenty to <em>kontekst</em> — w produkcji dokładasz je do promptu i wywołujesz model językowy.
    Poniżej widać surowe trafienia i przykładową „odpowiedź” zbudowaną tylko z retrievalu (bez LLM).
  </p>

  <label for="q">Pytanie (po polsku lub angielsku)</label>
  <textarea id="q" placeholder="Np. ile dni mam na zwrot butów kupionych online?"></textarea>
  <button type="button" id="go">Szukaj w bazie wiedzy</button>

  <div id="err" class="err" hidden></div>
  <div id="out" class="out" hidden>
    <h2>1. Trafienia (retrieval)</h2>
    <pre id="retrieved"></pre>
    <h2>2. Kontekst pod LLM (<code>contextForLlm</code>)</h2>
    <pre id="ctx"></pre>
    <h2>3. Odpowiedź demonstracyjna (bez modelu — jak można wykorzystać RAG)</h2>
    <pre id="ans"></pre>
  </div>

  <script>
    const $ = (id) => document.getElementById(id);
    $("go").addEventListener("click", async () => {
      $("err").hidden = true;
      $("out").hidden = true;
      const q = $("q").value.trim();
      if (!q) {
        $("err").textContent = "Wpisz pytanie.";
        $("err").hidden = false;
        return;
      }
      const btn = $("go");
      btn.disabled = true;
      try {
        const r = await fetch("/rag/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: q, topK: 4 }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || r.statusText);
        $("retrieved").textContent = JSON.stringify(data.retrieved, null, 2);
        $("ctx").textContent = data.contextForLlm;
        $("ans").textContent = data.answerDemo;
        $("out").hidden = false;
      } catch (e) {
        $("err").textContent = String(e.message || e);
        $("err").hidden = false;
      } finally {
        btn.disabled = false;
      }
    });
  </script>
</body>
</html>`;
}
