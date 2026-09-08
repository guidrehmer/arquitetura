// modules/briefing/BriefingModule.tsx
"use client";
import { toList } from "@/lib/parse/list";
import { useFormState } from "@/hooks/useFormState";
import { useGeneration } from "@/hooks/useGeneration";
import { ModuleShell } from "@/components/ModuleShell";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import type { BriefingInput, BriefingResult } from "./types";

const TAGS = ["BRIEFING", "PERGUNTAS"] as const;
const REQUIRED = ["BRIEFING"] as const;
const INITIAL: BriefingInput = {
  cliente: "", tipoProjeto: "", areaM2: "", ambientes: "", prazo: "",
  estiloReferencias: "", usuarios: "", necessidades: "", restricoes: "", orcamento: "",
};

export function toResult(blocks: Record<string, string>, raw: string): BriefingResult {
  return {
    briefing: blocks.BRIEFING ?? raw,
    perguntas: toList(blocks.PERGUNTAS),
  };
}

function BriefingResultView({ r }: { r: BriefingResult }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg">Briefing técnico</h3>
        <CopyButton text={r.briefing} />
      </div>
      <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{r.briefing}</pre>
      {r.perguntas.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Perguntas complementares</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">
            {r.perguntas.map((p, i) => <li key={i}>{p}</li>)}
          </ul>
        </div>
      )}
    </>
  );
}

export function BriefingModule() {
  const { input, set } = useFormState(INITIAL);
  const g = useGeneration<BriefingInput, BriefingResult>({ slug: "briefing", tags: TAGS, required: REQUIRED, toResult });

  return (
    <ModuleShell
      title="Briefing Inteligente"
      subtitle="Gere um briefing técnico estruturado."
      cost={g.cost}
      hint='Preencha os campos e clique em "Gerar briefing" — o documento estruturado aparecerá aqui.'
      loading={g.loading}
      error={g.error}
      missing={g.missing}
      result={g.result && <BriefingResultView r={g.result} />}
    >
      <form onSubmit={(e) => { e.preventDefault(); g.run(input); }} className="space-y-4">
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
        <Button type="submit" disabled={g.loading} aria-live="polite">
          {g.loading ? "Gerando…" : "Gerar briefing"}
        </Button>
      </form>
    </ModuleShell>
  );
}
