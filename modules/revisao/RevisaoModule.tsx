// modules/revisao/RevisaoModule.tsx
"use client";
import { toList } from "@/lib/parse/list";
import { useFormState } from "@/hooks/useFormState";
import { useGeneration } from "@/hooks/useGeneration";
import { ModuleShell } from "@/components/ModuleShell";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import { FOCOS, type RevisaoInput, type RevisaoResult } from "./types";

const TAGS = ["PROBLEMAS", "ATENCAO", "SUGESTOES", "PARECER", "NOTA"] as const;
const REQUIRED = ["PARECER"] as const;
const INITIAL: RevisaoInput = { tipoRevisao: "Marcenaria", ambiente: "", memorial: "", focos: [] };
const NOTA_VALIDA = /^(10|[0-9])$/;

export function toResult(blocks: Record<string, string>, raw: string): RevisaoResult {
  return {
    problemas: toList(blocks.PROBLEMAS),
    atencao: toList(blocks.ATENCAO),
    sugestoes: toList(blocks.SUGESTOES),
    parecer: blocks.PARECER ?? raw,
    nota: (blocks.NOTA ?? "").trim(),
  };
}

function RevisaoResultView({ r }: { r: RevisaoResult }) {
  return (
    <>
      <div className="flex items-center justify-between">
        <h3 className="font-display text-lg">Parecer técnico</h3>
        {NOTA_VALIDA.test(r.nota) && (
          <span className="font-display text-2xl text-[var(--accent)]">{r.nota}/10</span>
        )}
      </div>
      {r.problemas.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Problemas encontrados</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.problemas.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
      {r.atencao.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Pontos de atenção</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.atencao.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
      {r.sugestoes.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Sugestões de melhoria</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.sugestoes.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}
      {r.parecer && (
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm whitespace-pre-wrap">{r.parecer}</p>
          <CopyButton text={r.parecer} />
        </div>
      )}
    </>
  );
}

export function RevisaoModule() {
  const { input, setInput, set } = useFormState(INITIAL);
  const g = useGeneration<RevisaoInput, RevisaoResult>({ slug: "revisao", tags: TAGS, required: REQUIRED, toResult });

  const toggleFoco = (f: string) =>
    setInput((prev) => ({
      ...prev,
      focos: prev.focos.includes(f) ? prev.focos.filter((x) => x !== f) : [...prev.focos, f],
    }));

  return (
    <ModuleShell
      title="Revisão Técnica"
      subtitle="Marcenaria & marmoraria."
      cost={g.cost}
      hint='Preencha os campos e clique em "Revisar" — o parecer técnico aparecerá aqui.'
      loading={g.loading}
      error={g.error}
      missing={g.missing}
      result={g.result && <RevisaoResultView r={g.result} />}
    >
      <form onSubmit={(e) => { e.preventDefault(); g.run(input); }} className="space-y-4">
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
        <Button type="submit" disabled={g.loading} aria-live="polite">
          {g.loading ? "Revisando…" : "Revisar"}
        </Button>
      </form>
    </ModuleShell>
  );
}
