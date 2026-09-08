// modules/precificacao/PrecificacaoModule.tsx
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
import { SERVICOS, type PrecificacaoInput, type PrecificacaoResult } from "./types";

const CUSTO = getModule("precificacao").tokens;
const TAGS = ["TABELA", "TOTAL", "JUSTIFICATIVA", "PAGAMENTO"] as const;

export function PrecificacaoModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<PrecificacaoInput>({
    area: "", tipoProjeto: "", complexidade: "Média", regiao: "", prazo: "", servicos: [],
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PrecificacaoResult | null>(null);

  const set = (k: keyof PrecificacaoInput) =>
    (e: { target: { value: string } }) =>
      setInput((prev) => ({ ...prev, [k]: e.target.value }));

  const toggleServico = (s: string) =>
    setInput((prev) => ({
      ...prev,
      servicos: prev.servicos.includes(s)
        ? prev.servicos.filter((x) => x !== s)
        : [...prev.servicos, s],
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
      const { text } = await generate("precificacao", input);
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text, TAGS);
      setResult({
        tabela: blocks.TABELA ?? text,
        total: blocks.TOTAL ?? "",
        justificativa: blocks.JUSTIFICATIVA ?? "",
        pagamento: toList(blocks.PAGAMENTO),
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
        <h2 className="font-display text-2xl">Precificação por m²</h2>
        <p className="text-[var(--text-muted)]">Estimativa de valores com referências de mercado. Custo: {CUSTO} tokens.</p>
      </header>

      {!result && (
        <EmptyHint>Preencha os campos e clique em &quot;Calcular precificação&quot; — a estimativa aparecerá aqui.</EmptyHint>
      )}

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Área (m²)">
              <input className={inputClass} value={input.area} onChange={set("area")} required />
            </Field>
            <Field label="Complexidade">
              <select className={inputClass} value={input.complexidade} onChange={set("complexidade")}>
                <option>Baixa</option><option>Média</option><option>Alta</option>
              </select>
            </Field>
          </div>
          <Field label="Tipo de projeto">
            <input className={inputClass} value={input.tipoProjeto} onChange={set("tipoProjeto")} required />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Cidade / região">
              <input className={inputClass} value={input.regiao} onChange={set("regiao")} />
            </Field>
            <Field label="Prazo">
              <input className={inputClass} value={input.prazo} onChange={set("prazo")} />
            </Field>
          </div>
          <fieldset>
            <legend className="text-sm text-[var(--text-muted)] mb-2">Serviços incluídos</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SERVICOS.map((s) => (
                <label key={s} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={input.servicos.includes(s)}
                    onChange={() => toggleServico(s)}
                    className="accent-[var(--accent)]"
                  />
                  {s}
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Calculando…" : "Calcular precificação"}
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
            <h3 className="font-display text-lg">Estimativa</h3>
            <CopyButton text={`${result.tabela}\n\n${result.total}\n\n${result.justificativa}`} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{result.tabela}</pre>
          {result.total && <p className="font-display text-[var(--accent)]">{result.total}</p>}
          {result.justificativa && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-1">Justificativa técnica</h4>
              <p className="text-sm whitespace-pre-wrap">{result.justificativa}</p>
            </div>
          )}
          {result.pagamento.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Formas de pagamento</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {result.pagamento.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
