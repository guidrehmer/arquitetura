// modules/marketing/MarketingModule.tsx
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
import type { MarketingInput, MarketingResult } from "./types";

const CUSTO = getModule("marketing").tokens;
const TAGS = ["LEGENDA", "LEGENDA_B", "STORIES", "HASHTAGS", "DICA_IMAGEM"] as const;

export function MarketingModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<MarketingInput>({
    tipoConteudo: "", plataforma: "Instagram", descricao: "", tom: "", nicho: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MarketingResult | null>(null);

  const set = (k: keyof MarketingInput) =>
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
      const { text } = await generate("marketing", input);
      if (!charge(CUSTO)) {
        setError("Saldo de tokens insuficiente.");
        return;
      }
      const blocks = parseBlocks(text, TAGS);
      setResult({
        legenda: blocks.LEGENDA ?? text,
        legendaB: blocks.LEGENDA_B ?? "",
        stories: toList(blocks.STORIES),
        hashtags: blocks.HASHTAGS ?? "",
        dicaImagem: blocks.DICA_IMAGEM ?? "",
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
        <h2 className="font-display text-2xl">Marketing & Posts</h2>
        <p className="text-[var(--text-muted)]">Legendas, stories e hashtags. Custo: {CUSTO} tokens.</p>
      </header>

      {!result && (
        <EmptyHint>Preencha os campos e clique em &quot;Gerar conteúdo&quot; — legendas, stories e hashtags aparecerão aqui.</EmptyHint>
      )}

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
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
          <Button type="submit" disabled={loading} aria-live="polite">
            {loading ? "Gerando…" : "Gerar conteúdo"}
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
          <h3 className="font-display text-lg">Conteúdo gerado</h3>
          <div>
            <div className="flex items-center justify-between mb-1">
              <h4 className="text-sm text-[var(--text-muted)]">Legenda principal</h4>
              <CopyButton text={result.legenda} />
            </div>
            <p className="text-sm whitespace-pre-wrap">{result.legenda}</p>
          </div>
          {result.legendaB && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm text-[var(--text-muted)]">Legenda alternativa (A/B)</h4>
                <CopyButton text={result.legendaB} />
              </div>
              <p className="text-sm whitespace-pre-wrap">{result.legendaB}</p>
            </div>
          )}
          {result.stories.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Roteiro de stories</h4>
              <ol className="list-decimal pl-5 space-y-1 text-sm">{result.stories.map((s, i) => <li key={i}>{s}</li>)}</ol>
            </div>
          )}
          {result.hashtags && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <h4 className="text-sm text-[var(--text-muted)]">Hashtags</h4>
                <CopyButton text={result.hashtags} />
              </div>
              <p className="text-sm text-[var(--accent)] break-words">{result.hashtags}</p>
            </div>
          )}
          {result.dicaImagem && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-1">Dica de imagem</h4>
              <p className="text-sm whitespace-pre-wrap">{result.dicaImagem}</p>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
