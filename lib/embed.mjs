import { pipeline } from "@xenova/transformers";

/** Xenova/all-MiniLM-L6-v2 — 384 wymiary, działa offline (pierwsze uruchomienie pobiera model). */
let extractorPromise;

export async function embedText(text) {
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("embedText: pusty tekst");
  }

  extractorPromise ??= pipeline(
    "feature-extraction",
    "Xenova/all-MiniLM-L6-v2",
  );
  const extractor = await extractorPromise;

  const out = await extractor(trimmed, {
    pooling: "mean",
    normalize: true,
  });

  const raw = out?.data ?? out;
  const vec = Array.from(raw);
  if (vec.length !== 384) {
    throw new Error(`Oczekiwano embeddingu 384-D, jest ${vec.length}`);
  }
  return vec;
}
