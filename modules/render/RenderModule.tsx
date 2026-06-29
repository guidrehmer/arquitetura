// modules/render/RenderModule.tsx
"use client";
import { useState } from "react";
import { generate } from "@/lib/llm/client";
import { parseBlocks } from "@/lib/parse/blocks";
import { useApp } from "@/lib/store";
import { getModule } from "@/lib/modules";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import type { RenderInput, RenderResult } from "./types";

const CUSTO = getModule("render")!.tokens;

export function RenderModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<RenderInput>({
    ambiente: "", estilo: "", iluminacao: "", formato: "Midjourney", detalhes: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RenderResult | null>(null);

  const set = (k: keyof RenderInput) => (e: { target: { value: string } }) =>
    setInput((prev) => ({ ...prev, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (useApp.getState().balance < CUSTO) {
      setError("Saldo de tokens insuficiente.");
      return;
    }
    setLoading(true);
    try {
      const text = await generate("render", input);
      // Debita só em sucesso; se o saldo acabou durante a geração, não exibe.
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text);
      setResult({
        prompt: blocks.PROMPT ?? text,
        variacoes: (blocks.VARIACOES ?? "")
          .split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">Render com IA</h2>
        <p className="text-[var(--text-muted)]">Gere um prompt de imagem otimizado. Custo: {CUSTO} tokens.</p>
      </header>

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Tipo de ambiente">
            <input className={inputClass} value={input.ambiente} onChange={set("ambiente")} required />
          </Field>
          <Field label="Estilo arquitetônico">
            <input className={inputClass} value={input.estilo} onChange={set("estilo")} required />
          </Field>
          <Field label="Iluminação">
            <input className={inputClass} value={input.iluminacao} onChange={set("iluminacao")} />
          </Field>
          <Field label="Formato de saída">
            <select className={inputClass} value={input.formato} onChange={set("formato")}>
              <option>ChatGPT</option><option>Midjourney</option>
              <option>Gemini</option><option>Stable Diffusion</option>
            </select>
          </Field>
          <Field label="Detalhes livres (materiais, cores, peças)">
            <textarea className={inputClass} rows={3} value={input.detalhes} onChange={set("detalhes")} />
          </Field>
          <Button type="submit" disabled={loading}>
            {loading ? "Gerando…" : "Gerar prompt"}
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-[var(--danger)]">
          <p className="text-[var(--danger)]">{error}</p>
        </Card>
      )}

      {result && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Prompt gerado</h3>
            <CopyButton text={result.prompt} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{result.prompt}</pre>
          {result.variacoes.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Dicas de variação</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {result.variacoes.map((v, i) => <li key={i}>{v}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
