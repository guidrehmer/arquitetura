// modules/briefing/BriefingModule.tsx
"use client";
import { useState } from "react";
import { generate } from "@/lib/llm/client";
import { parseBlocks } from "@/lib/parse/blocks";
import { toList } from "@/lib/parse/list";
import { useApp } from "@/lib/store";
import { getModule } from "@/lib/modules";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import { EmptyHint } from "@/components/ui/EmptyHint";
import type { BriefingInput, BriefingResult } from "./types";

const CUSTO = getModule("briefing").tokens;
const TAGS = ["BRIEFING", "PERGUNTAS"] as const;

export function BriefingModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<BriefingInput>({
    cliente: "", tipoProjeto: "", areaM2: "", ambientes: "", prazo: "",
    estiloReferencias: "", usuarios: "", necessidades: "", restricoes: "", orcamento: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BriefingResult | null>(null);

  const set = (k: keyof BriefingInput) =>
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
      const { text } = await generate("briefing", input);
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text, TAGS);
      setResult({
        briefing: blocks.BRIEFING ?? text,
        perguntas: toList(blocks.PERGUNTAS),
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
        <h2 className="font-display text-2xl">Briefing Inteligente</h2>
        <p className="text-[var(--text-muted)]">Gere um briefing técnico estruturado. Custo: {CUSTO} tokens.</p>
      </header>

      {!result && (
        <EmptyHint>Preencha os campos e clique em &quot;Gerar briefing&quot; — o documento estruturado aparecerá aqui.</EmptyHint>
      )}

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Cliente">
            <input className={inputClass} value={input.cliente} onChange={set("cliente")} required />
          </Field>
          <Field label="Tipo de projeto">
            <input className={inputClass} value={input.tipoProjeto} onChange={set("tipoProjeto")} required />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Área (m²)">
              <input className={inputClass} value={input.areaM2} onChange={set("areaM2")} />
            </Field>
            <Field label="Nº de ambientes">
              <input className={inputClass} value={input.ambientes} onChange={set("ambientes")} />
            </Field>
          </div>
          <Field label="Prazo">
            <input className={inputClass} value={input.prazo} onChange={set("prazo")} />
          </Field>
          <Field label="Estilo / referências">
            <textarea className={inputClass} rows={2} value={input.estiloReferencias} onChange={set("estiloReferencias")} />
          </Field>
          <Field label="Quem usa o espaço">
            <textarea className={inputClass} rows={2} value={input.usuarios} onChange={set("usuarios")} />
          </Field>
          <Field label="Necessidades e prioridades">
            <textarea className={inputClass} rows={2} value={input.necessidades} onChange={set("necessidades")} />
          </Field>
          <Field label="Restrições">
            <textarea className={inputClass} rows={2} value={input.restricoes} onChange={set("restricoes")} />
          </Field>
          <Field label="Orçamento">
            <input className={inputClass} value={input.orcamento} onChange={set("orcamento")} />
          </Field>
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Gerando…" : "Gerar briefing"}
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
            <h3 className="font-display text-lg">Briefing técnico</h3>
            <CopyButton text={result.briefing} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{result.briefing}</pre>
          {result.perguntas.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Perguntas complementares</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {result.perguntas.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
