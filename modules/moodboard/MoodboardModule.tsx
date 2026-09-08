// modules/moodboard/MoodboardModule.tsx
"use client";
import { useState } from "react";
import { generate } from "@/lib/llm/client";
import { parseBlocks } from "@/lib/parse/blocks";
import { toList } from "@/lib/parse/list";
import { parsePalette } from "@/lib/parse/palette";
import { useApp } from "@/lib/store";
import { getModule } from "@/lib/modules";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import { Swatch } from "@/components/ui/Swatch";
import { EmptyHint } from "@/components/ui/EmptyHint";
import type { MoodboardInput, MoodboardResult } from "./types";

const CUSTO = getModule("moodboard").tokens;
const TAGS = ["PALETA", "CONCEITO", "MATERIAIS", "REFERENCIAS", "TEXTURAS", "PROMPT"] as const;


export function MoodboardModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<MoodboardInput>({
    estilo: "", ambiente: "", paletaBase: "", referencias: "", restricoes: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MoodboardResult | null>(null);

  const set = (k: keyof MoodboardInput) =>
    (e: { target: { value: string } }) =>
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
      const { text } = await generate("moodboard", input);
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text, TAGS);
      setResult({
        paleta: parsePalette(blocks.PALETA ?? ""),
        conceito: blocks.CONCEITO ?? "",
        materiais: toList(blocks.MATERIAIS),
        referencias: toList(blocks.REFERENCIAS),
        texturas: toList(blocks.TEXTURAS),
        prompt: blocks.PROMPT ?? "",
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
        <h2 className="font-display text-2xl">Moodboard & Paleta</h2>
        <p className="text-[var(--text-muted)]">Paleta de 6 cores, conceito e referências. Custo: {CUSTO} tokens.</p>
      </header>

      {!result && (
        <EmptyHint>Preencha os campos e clique em &quot;Gerar moodboard&quot; — a paleta e o conceito aparecerão aqui.</EmptyHint>
      )}

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Estilo principal">
              <input className={inputClass} value={input.estilo} onChange={set("estilo")} required />
            </Field>
            <Field label="Ambiente">
              <input className={inputClass} value={input.ambiente} onChange={set("ambiente")} />
            </Field>
          </div>
          <Field label="Paleta base desejada">
            <input className={inputClass} value={input.paletaBase} onChange={set("paletaBase")} />
          </Field>
          <Field label="Referências do cliente">
            <textarea className={inputClass} rows={2} value={input.referencias} onChange={set("referencias")} />
          </Field>
          <Field label="Restrições">
            <textarea className={inputClass} rows={2} value={input.restricoes} onChange={set("restricoes")} />
          </Field>
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Gerando…" : "Gerar moodboard"}
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-[var(--danger)]">
          <p role="alert" className="text-[var(--danger)]">{error}</p>
        </Card>
      )}

      {result && (
        <Card className="space-y-5">
          <h3 className="font-display text-lg">Moodboard</h3>
          {result.paleta.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {result.paleta.map((c, i) => <Swatch key={i} hex={c.hex} nome={c.nome} uso={c.uso} />)}
            </div>
          )}
          {result.conceito && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-1">Conceito</h4>
              <p className="text-sm whitespace-pre-wrap">{result.conceito}</p>
            </div>
          )}
          {result.materiais.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Materiais principais</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.materiais.map((m, i) => <li key={i}>{m}</li>)}</ul>
            </div>
          )}
          {result.referencias.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Referências visuais</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.referencias.map((r, i) => <li key={i}>{r}</li>)}</ul>
            </div>
          )}
          {result.texturas.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Texturas & acabamentos</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.texturas.map((t, i) => <li key={i}>{t}</li>)}</ul>
            </div>
          )}
          {result.prompt && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm text-[var(--text-muted)]">Prompt do moodboard</h4>
                <CopyButton text={result.prompt} />
              </div>
              <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{result.prompt}</pre>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
