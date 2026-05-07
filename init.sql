CREATE EXTENSION IF NOT EXISTS vector;

-- Kontekst rozmowy (np. notatki ze spotkania)
CREATE TABLE session_turns (
    id          BIGSERIAL PRIMARY KEY,
    session_id  TEXT NOT NULL,
    turn_index  INT NOT NULL,
    role        TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, turn_index)
);

CREATE INDEX idx_session_turns_session ON session_turns (session_id, turn_index DESC);

-- RAG: fragmenty z embeddingami (Xenova/all-MiniLM-L6-v2 → 384 wymiary)
CREATE TABLE rag_chunks (
    id          BIGSERIAL PRIMARY KEY,
    source      TEXT NOT NULL DEFAULT '',
    content     TEXT NOT NULL,
    embedding   vector(384) NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Jeden brief na spotkanie: source = meeting:<uuid>:brief
CREATE UNIQUE INDEX rag_meeting_brief_unique
    ON rag_chunks (source)
    WHERE source LIKE 'meeting:%:brief';

CREATE INDEX rag_chunks_embedding_hnsw
    ON rag_chunks
    USING hnsw (embedding vector_cosine_ops);
