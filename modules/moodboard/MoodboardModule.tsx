// modules/moodboard/MoodboardModule.tsx
"use client";
import { toList } from "@/lib/parse/list";
import { parsePalette } from "@/lib/parse/palette";
import { useFormState } from "@/hooks/useFormState";
import { useGeneration } from "@/hooks/useGeneration";
import { ModuleShell } from "@/components/ModuleShell";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import { Swatch } from "@/components/ui/Swatch";
import type { MoodboardInput, MoodboardResult } from "./types";

const TAGS = ["PALETA", "CONCEITO", "MATERIAIS", "REFERENCIAS", "TEXTURAS", "PROMPT"] as const;
const REQUIRED = ["PALETA", "CONCEITO"] as const;
const INITIAL: MoodboardInput = { estilo: "", ambiente: "", paletaBase: "", referencias: "", restricoes: "" };

export function toResult(blocks: Record<string, string>): MoodboardResult {
  return {
    paleta: parsePalette(blocks.PALETA ?? ""),
    conceito: blocks.CONCEITO ?? "",
    materiais: toList(blocks.MATERIAIS),
    referencias: toList(blocks.REFERENCIAS),
    texturas: toList(blocks.TEXTURAS),
    prompt: blocks.PROMPT ?? "",
  };
}

function MoodboardResultView({ r }: { r: MoodboardResult }) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-lg">Moodboard</h3>
      {r.paleta.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {r.paleta.map((c, i) => <Swatch key={i} hex={c.hex} nome={c.nome} uso={c.uso} />)}
        </div>
      )}
      {r.conceito && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-1">Conceito</h4>
          <p className="text-sm whitespace-pre-wrap">{r.conceito}</p>
        </div>
      )}
      {r.materiais.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Materiais principais</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.materiais.map((m, i) => <li key={i}>{m}</li>)}</ul>
        </div>
      )}
      {r.referencias.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Referências visuais</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.referencias.map((x, i) => <li key={i}>{x}</li>)}</ul>
        </div>
      )}
      {r.texturas.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Texturas & acabamentos</h4>
          <ul className="list-disc pl-5 space-y-1 text-sm">{r.texturas.map((t, i) => <li key={i}>{t}</li>)}</ul>
        </div>
      )}
      {r.prompt && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm text-[var(--text-muted)]">Prompt do moodboard</h4>
            <CopyButton text={r.prompt} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{r.prompt}</pre>
        </div>
      )}
    </div>
  );
}

export function MoodboardModule() {
  const { input, set } = useFormState(INITIAL);
  const g = useGeneration<MoodboardInput, MoodboardResult>({ slug: "moodboard", tags: TAGS, required: REQUIRED, toResult });

  return (
    <ModuleShell
      title="Moodboard & Paleta"
      subtitle="Paleta de 6 cores, conceito e referências."
      cost={g.cost}
      hint='Preencha os campos e clique em "Gerar moodboard" — a paleta e o conceito aparecerão aqui.'
      loading={g.loading}
      error={g.error}
      missing={g.missing}
      result={g.result && <MoodboardResultView r={g.result} />}
    >
      <form onSubmit={(e) => { e.preventDefault(); g.run(input); }} className="space-y-4">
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
        <Button type="submit" disabled={g.loading} aria-live="polite">
          {g.loading ? "Gerando…" : "Gerar moodboard"}
        </Button>
      </form>
    </ModuleShell>
  );
}
