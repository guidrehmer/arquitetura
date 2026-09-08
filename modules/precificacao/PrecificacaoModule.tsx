// modules/precificacao/PrecificacaoModule.tsx
"use client";
import { toList } from "@/lib/parse/list";
import { useFormState } from "@/hooks/useFormState";
import { useGeneration } from "@/hooks/useGeneration";
import { ModuleShell } from "@/components/ModuleShell";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import { SERVICOS, type PrecificacaoInput, type PrecificacaoResult } from "./types";

const TAGS = ["TABELA", "TOTAL", "JUSTIFICATIVA", "PAGAMENTO"] as const;
const REQUIRED = ["TABELA"] as const;
const INITIAL: PrecificacaoInput = {
  area: "", tipoProjeto: "", complexidade: "Média", regiao: "", prazo: "", servicos: [],
};

export function toResult(blocks: Record<string, string>, raw: string): PrecificacaoResult {
  return {
    tabela: blocks.TABELA ?? raw,
    total: blocks.TOTAL ?? "",
    justificativa: blocks.JUSTIFICATIVA ?? "",
    pagamento: toList(blocks.PAGAMENTO),
  };
}

function PrecificacaoResultView({ r }: { r: PrecificacaoResult }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg">Estimativa</h3>
        <CopyButton text={`${r.tabela}\n\n${r.total}\n\n${r.justificativa}`} />
      </div>
      <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{r.tabela}</pre>
      {r.total && <p className="font-display text-[var(--accent)]">{r.total}</p>}
      {r.justificativa && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-1">Justificativa técnica</h4>
          <p className="text-sm whitespace-pre-wrap">{r.justificativa}</p>
        </div>
      )}
      {r.pagamento.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Formas de pagamento</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {r.pagamento.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </div>
      )}
    </>
  );
}

export function PrecificacaoModule() {
  const { input, setInput, set } = useFormState(INITIAL);
  const g = useGeneration<PrecificacaoInput, PrecificacaoResult>({ slug: "precificacao", tags: TAGS, required: REQUIRED, toResult });

  const toggleServico = (s: string) =>
    setInput((prev) => ({
      ...prev,
      servicos: prev.servicos.includes(s)
        ? prev.servicos.filter((x) => x !== s)
        : [...prev.servicos, s],
    }));

  return (
    <ModuleShell
      title="Precificação por m²"
      subtitle="Estimativa de valores com referências de mercado."
      cost={g.cost}
      hint='Preencha os campos e clique em "Calcular precificação" — a estimativa aparecerá aqui.'
      loading={g.loading}
      error={g.error}
      missing={g.missing}
      result={g.result && <PrecificacaoResultView r={g.result} />}
    >
      <form onSubmit={(e) => { e.preventDefault(); g.run(input); }} className="space-y-4">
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
        <Button type="submit" disabled={g.loading} aria-live="polite">
          {g.loading ? "Calculando…" : "Calcular precificação"}
        </Button>
      </form>
    </ModuleShell>
  );
}
