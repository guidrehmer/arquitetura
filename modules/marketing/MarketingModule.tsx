// modules/marketing/MarketingModule.tsx
"use client";
import { toList } from "@/lib/parse/list";
import { useFormState } from "@/hooks/useFormState";
import { useGeneration } from "@/hooks/useGeneration";
import { ModuleShell } from "@/components/ModuleShell";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";
import { CopyButton } from "@/components/ui/CopyButton";
import type { MarketingInput, MarketingResult } from "./types";

const TAGS = ["LEGENDA", "LEGENDA_B", "STORIES", "HASHTAGS", "DICA_IMAGEM"] as const;
const REQUIRED = ["LEGENDA"] as const;
const INITIAL: MarketingInput = { tipoConteudo: "", plataforma: "Instagram", descricao: "", tom: "", nicho: "" };

export function toResult(blocks: Record<string, string>, raw: string): MarketingResult {
  return {
    legenda: blocks.LEGENDA ?? raw,
    legendaB: blocks.LEGENDA_B ?? "",
    stories: toList(blocks.STORIES),
    hashtags: blocks.HASHTAGS ?? "",
    dicaImagem: blocks.DICA_IMAGEM ?? "",
  };
}

function MarketingResultView({ r }: { r: MarketingResult }) {
  return (
    <div className="space-y-5">
      <h3 className="font-display text-lg">Conteúdo gerado</h3>
      <div>
        <div className="flex items-center justify-between mb-1">
          <h4 className="text-sm text-[var(--text-muted)]">Legenda principal</h4>
          <CopyButton text={r.legenda} />
        </div>
        <p className="text-sm whitespace-pre-wrap">{r.legenda}</p>
      </div>
      {r.legendaB && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm text-[var(--text-muted)]">Legenda alternativa (A/B)</h4>
            <CopyButton text={r.legendaB} />
          </div>
          <p className="text-sm whitespace-pre-wrap">{r.legendaB}</p>
        </div>
      )}
      {r.stories.length > 0 && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-2">Roteiro de stories</h4>
          <ol className="list-decimal pl-5 space-y-1 text-sm">{r.stories.map((s, i) => <li key={i}>{s}</li>)}</ol>
        </div>
      )}
      {r.hashtags && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm text-[var(--text-muted)]">Hashtags</h4>
            <CopyButton text={r.hashtags} />
          </div>
          <p className="text-sm text-[var(--accent)] break-words">{r.hashtags}</p>
        </div>
      )}
      {r.dicaImagem && (
        <div>
          <h4 className="text-sm text-[var(--text-muted)] mb-1">Dica de imagem</h4>
          <p className="text-sm whitespace-pre-wrap">{r.dicaImagem}</p>
        </div>
      )}
    </div>
  );
}

export function MarketingModule() {
  const { input, set } = useFormState(INITIAL);
  const g = useGeneration<MarketingInput, MarketingResult>({ slug: "marketing", tags: TAGS, required: REQUIRED, toResult });

  return (
    <ModuleShell
      title="Marketing & Posts"
      subtitle="Legendas, stories e hashtags."
      cost={g.cost}
      hint='Preencha os campos e clique em "Gerar conteúdo" — legendas, stories e hashtags aparecerão aqui.'
      loading={g.loading}
      error={g.error}
      missing={g.missing}
      result={g.result && <MarketingResultView r={g.result} />}
    >
      <form onSubmit={(e) => { e.preventDefault(); g.run(input); }} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tipo de conteúdo">
            <input className={inputClass} value={input.tipoConteudo} onChange={set("tipoConteudo")} required />
          </Field>
          <Field label="Plataforma">
            <select className={inputClass} value={input.plataforma} onChange={set("plataforma")}>
              <option>Instagram</option><option>LinkedIn</option>
              <option>TikTok</option><option>WhatsApp</option>
            </select>
          </Field>
        </div>
        <Field label="Descrição do projeto">
          <textarea className={inputClass} rows={3} value={input.descricao} onChange={set("descricao")} required />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Tom de comunicação">
            <input className={inputClass} value={input.tom} onChange={set("tom")} />
          </Field>
          <Field label="Hashtags / nicho">
            <input className={inputClass} value={input.nicho} onChange={set("nicho")} />
          </Field>
        </div>
        <Button type="submit" disabled={g.loading} aria-live="polite">
          {g.loading ? "Gerando…" : "Gerar conteúdo"}
        </Button>
      </form>
    </ModuleShell>
  );
}
