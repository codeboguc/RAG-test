# RAG-test

Testowy projekt **RAG** (Retrieval-Augmented Generation): **Postgres + [pgvector](https://github.com/pgvector/pgvector)**, embeddingi lokalnie (**[Transformers.js](https://github.com/xenova/transformers.js)** / MiniLM 384-D), mały serwer **Express**.

Repozytorium: [github.com/codeboguc/RAG-test](https://github.com/codeboguc/RAG-test)

## Wymagania

- [Docker](https://docs.docker.com/get-docker/) (obraz `pgvector/pgvector:pg16`)
- [Node.js](https://nodejs.org/) 18+

## Szybki start

```bash
docker compose up -d
npm install
npm run demo    # zasiew danych + czytelny opis kroków w konsoli
npm start       # API + strony podglądu
```

- **Przykład RAG w przeglądarce:** [http://localhost:3000/rag/try](http://localhost:3000/rag/try)  
- **Podgląd tabel (`rag_chunks`, `session_turns`):** [http://localhost:3000/rag/overview](http://localhost:3000/rag/overview)  
- **JSON:** [http://localhost:3000/rag/overview?format=json](http://localhost:3000/rag/overview?format=json)

Domyślne połączenie z bazą: `postgresql://rga:rga@localhost:5433/rga_test` (port **5433** na hoście, żeby nie kolidować z lokalnym Postgresem na 5432). Nadpisanie: zmienna `DATABASE_URL`.

## Skrypty

| Skrypt        | Opis |
|---------------|------|
| `npm run demo`    | Seed korpusu, brief, tura sesji, retrieval — wyjaśnienie krok po kroku |
| `npm run explore` | Odczyt stanu bazy (konsola) |
| `npm start`       | Serwer HTTP (port `3000` lub `PORT`) |

## API (skrót)

- `POST /rag/ingest` — `{ "source"?, "content" }` — zapis chunka z embeddingiem  
- `POST /rag/query` — `{ "query", "limit"? }` — sam retrieval  
- `POST /rag/ask` — `{ "question", "topK"? }` — retrieval + `contextForLlm` + `answerDemo` (bez wywołania LLM)  
- `POST /meetings`, `PUT /meetings/:id/brief`, `POST /meetings/:id/turns`, `GET /meetings/:id` — sesje / notatki

Pierwsze uruchomienie modelu embeddingów może pobrać pliki modelu (cache lokalny).

## Struktura

- `init.sql` — `vector`, `rag_chunks`, `session_turns`  
- `lib/db.mjs`, `lib/embed.mjs`, `lib/pool.mjs` — DB + embeddingi  
- `lib/ragAsk.mjs`, `lib/overview.mjs`, `lib/*Html.mjs` — demonstracja i widoki  
- `server.mjs` — routing  
- `rag_demo.mjs`, `explore.mjs` — CLI

## Licencja

Użyj według potrzeb (brak wymuszonej licencji w tym szkielecie).
