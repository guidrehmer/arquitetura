// hooks/useGeneration.ts
// Ciclo de geração de um módulo de texto: chama o proxy, faz parse dos blocos,
// espelha o saldo devolvido pelo servidor e persiste o resultado na sessão.
// Não há pré-checagem de saldo no cliente: quem decide (e debita) é o servidor.
"use client";
import { useState } from "react";
import { generate } from "@/lib/llm/client";
import { parseBlocks, missingBlocks } from "@/lib/parse/blocks";
import { getModule, type ModuleSlug } from "@/lib/modules";
import { useApp } from "@/lib/store";
import { readSession, writeSession, clearSession } from "@/lib/session";

export type UseGenerationOptions<TResult> = {
  slug: ModuleSlug;
  tags: readonly string[];     // allowlist p/ parseBlocks
  required: readonly string[]; // p/ missingBlocks
  toResult: (blocks: Record<string, string>, raw: string) => TResult;
};

type Persisted<TResult> = { result: TResult; missing: string[] };

export function useGeneration<TInput extends Record<string, unknown>, TResult>(
  opts: UseGenerationOptions<TResult>,
) {
  const { slug, tags, required, toResult } = opts;
  const key = `gen:${slug}`;
  const cost = getModule(slug).tokens;

  // Restaura da sessão via lazy initializer (não usar setState em useEffect).
  const [persisted] = useState(() => readSession<Persisted<TResult>>(key));
  const [result, setResult] = useState<TResult | null>(persisted?.result ?? null);
  const [missing, setMissing] = useState<string[]>(persisted?.missing ?? []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(input: TInput): Promise<void> {
    setError(null);
    setLoading(true);
    try {
      const { text, balance } = await generate(slug, input);
      const blocks = parseBlocks(text, tags);
      const next = toResult(blocks, text);
      const miss = missingBlocks(blocks, required);
      setResult(next);
      setMissing(miss);
      if (typeof balance === "number") useApp.getState().setBalance(balance);
      writeSession(key, { result: next, missing: miss } satisfies Persisted<TResult>);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  function reset(): void {
    setResult(null);
    setMissing([]);
    setError(null);
    clearSession(key);
  }

  return { run, loading, error, result, missing, cost, reset };
}
