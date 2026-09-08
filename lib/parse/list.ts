// lib/parse/list.ts
// Converte texto em lista: uma entrada por linha, sem marcadores (-, *, •) e sem linhas vazias.
export const toList = (raw?: string): string[] =>
  (raw ?? "").split("\n").map((l) => l.replace(/^\s*[-*•]\s*/, "").trim()).filter(Boolean);
