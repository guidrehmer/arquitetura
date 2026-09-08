// modules/revisao/RevisaoModule.tsx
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
import { EmptyHint } from "@/components/ui/EmptyHint";
import { FOCOS, type RevisaoInput, type RevisaoResult } from "./types";

const CUSTO = getModule("revisao")!.tokens;

function toList(raw: string | undefined): string[] {
  return (raw ?? "").split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean);
}

export function RevisaoModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<RevisaoInput>({
    tipoRevisao: "Marcenaria", ambiente: "", memorial: "", focos: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RevisaoResult | null>(null);

  const set = (k: keyof RevisaoInput) =>
    (e: { target: { value: string } }) =>
      setInput((prev) => ({ ...prev, [k]: e.target.value }));

  const toggleFoco = (f: string) =>
    setInput((prev) => ({
      ...prev,
      focos: prev.focos.includes(f) ? prev.focos.filter((x) => x !== f) : [...prev.focos, f],
    }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (useApp.getState().balance < CUSTO) {
      setError("Saldo de tokens insuficiente.");
      return;
    }
    setLoading(true);
    try {
      const text = await generate("revisao", input);
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text);
      setResult({
        problemas: toList(blocks.PROBLEMAS),
        atencao: toList(blocks.ATENCAO),
        sugestoes: toList(blocks.SUGESTOES),
        parecer: blocks.PARECER ?? text,
        nota: (blocks.NOTA ?? "").trim(),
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
        <h2 className="font-display text-2xl">Revisão Técnica</h2>
        <p className="text-[var(--text-muted)]">Marcenaria & marmoraria. Custo: {CUSTO} tokens.</p>
      </header>

      {!result && (
        <EmptyHint>Preencha os campos e clique em &quot;Revisar&quot; — o parecer técnico aparecerá aqui.</EmptyHint>
      )}

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Tipo de revisão">
              <select className={inputClass} value={input.tipoRevisao} onChange={set("tipoRevisao")}>
                <option>Marcenaria</option><option>Marmoraria</option>
              </select>
            </Field>
            <Field label="Ambiente">
              <input className={inputClass} value={input.ambiente} onChange={set("ambiente")} />
            </Field>
          </div>
          <Field label="Especificação / memorial">
            <textarea className={inputClass} rows={8} value={input.memorial} onChange={set("memorial")} required />
          </Field>
          <fieldset>
            <legend className="text-sm text-[var(--text-muted)] mb-2">Foco da revisão</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FOCOS.map((f) => (
                <label key={f} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={input.focos.includes(f)}
                    onChange={() => toggleFoco(f)}
                    className="accent-[var(--accent)]"
                  />
                  {f}
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Revisando…" : "Revisar"}
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-[var(--danger)]">
          <p role="alert" className="text-[var(--danger)]">{error}</p>
        </Card>
      )}

      {result && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Parecer técnico</h3>
            {result.nota && (
              <span className="font-display text-2xl text-[var(--accent)]">{result.nota}/10</span>
            )}
          </div>
          {result.problemas.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Problemas encontrados</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.problemas.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </div>
          )}
          {result.atencao.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Pontos de atenção</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.atencao.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </div>
          )}
          {result.sugestoes.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Sugestões de melhoria</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">{result.sugestoes.map((p, i) => <li key={i}>{p}</li>)}</ul>
            </div>
          )}
          {result.parecer && (
            <div className="flex items-start justify-between gap-4">
              <p className="text-sm whitespace-pre-wrap">{result.parecer}</p>
              <CopyButton text={result.parecer} />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
