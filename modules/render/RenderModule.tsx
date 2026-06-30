// modules/render/RenderModule.tsx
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
import type { AspectRatio } from "@/lib/llm/gemini";
import type { RenderInput, RenderResult } from "./types";

const CUSTO = getModule("render")!.tokens;
const MAX_REF_BYTES = 5 * 1024 * 1024;

function fileToBase64(file: File): Promise<{ data: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result);
      resolve({ data: result.split(",")[1] ?? "", mime: file.type || "image/png" });
    };
    reader.onerror = () => reject(new Error("Falha ao ler o arquivo."));
    reader.readAsDataURL(file);
  });
}

export function RenderModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<RenderInput>({
    ambiente: "", estilo: "", iluminacao: "", formato: "Midjourney",
    detalhes: "", aspectRatio: "16:9",
  });
  const [refImage, setRefImage] = useState<{ data: string; mime: string } | null>(null);
  const [refError, setRefError] = useState<string | null>(null);
  const [stage, setStage] = useState<"idle" | "prompt" | "imagem">("idle");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RenderResult | null>(null);

  const loading = stage !== "idle";

  const set = (k: keyof RenderInput) =>
    (e: { target: { value: string } }) =>
      setInput((prev) => ({ ...prev, [k]: e.target.value }));

  async function onRefChange(e: React.ChangeEvent<HTMLInputElement>) {
    setRefError(null);
    const file = e.target.files?.[0];
    if (!file) { setRefImage(null); return; }
    if (file.size > MAX_REF_BYTES) {
      setRefError("Imagem muito grande (máx. 5 MB).");
      setRefImage(null);
      e.target.value = "";
      return;
    }
    setRefImage(await fileToBase64(file));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (useApp.getState().balance < CUSTO) {
      setError("Saldo de tokens insuficiente.");
      return;
    }
    try {
      setStage("prompt");
      const text = await generate("render", input);
      const blocks = parseBlocks(text);
      const prompt = blocks.PROMPT ?? text;
      const variacoes = (blocks.VARIACOES ?? "")
        .split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean);

      setStage("imagem");
      const res = await fetch("/api/render-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          aspectRatio: input.aspectRatio,
          referenceImage: refImage?.data,
          referenceMime: refImage?.mime,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Falha ao gerar a imagem."); return; }

      // A imagem já foi gerada (e paga na API): sempre exibe.
      setResult({
        prompt, variacoes,
        imagem: `data:${data.mimeType};base64,${data.image}`,
      });
      charge(CUSTO); // débito best-effort do custo do render
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setStage("idle");
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">Render com IA</h2>
        <p className="text-[var(--text-muted)]">Gera o prompt e a imagem do render. Custo: {CUSTO} tokens.</p>
      </header>

      <Card>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Tipo de ambiente">
            <input className={inputClass} value={input.ambiente} onChange={set("ambiente")} required />
          </Field>
          <Field label="Estilo arquitetônico">
            <input className={inputClass} value={input.estilo} onChange={set("estilo")} required />
          </Field>
          <Field label="Iluminação">
            <input className={inputClass} value={input.iluminacao} onChange={set("iluminacao")} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Formato do prompt">
              <select className={inputClass} value={input.formato} onChange={set("formato")}>
                <option>ChatGPT</option><option>Midjourney</option>
                <option>Gemini</option><option>Stable Diffusion</option>
              </select>
            </Field>
            <Field label="Proporção da imagem">
              <select className={inputClass} value={input.aspectRatio}
                onChange={(e) => setInput((p) => ({ ...p, aspectRatio: e.target.value as AspectRatio }))}>
                <option value="16:9">16:9 — paisagem</option>
                <option value="3:2">3:2 — foto</option>
                <option value="9:16">9:16 — retrato</option>
              </select>
            </Field>
          </div>
          <Field label="Detalhes livres (materiais, cores, peças)">
            <textarea className={inputClass} rows={3} value={input.detalhes} onChange={set("detalhes")} />
          </Field>
          <div>
            <label className="block space-y-1.5">
              <span className="text-sm text-[var(--text-muted)]">Imagem de referência (opcional — foto, planta ou croqui)</span>
              <input type="file" accept="image/*" onChange={onRefChange}
                className="block w-full text-sm text-[var(--text-muted)] file:mr-3 file:rounded-md file:border-0 file:bg-[var(--surface-2)] file:px-3 file:py-1.5 file:text-[var(--text)]" />
            </label>
            {refError && <p className="mt-1 text-sm text-[var(--danger)]">{refError}</p>}
          </div>
          <Button type="submit" disabled={loading}>
            {stage === "prompt" ? "Gerando prompt…" : stage === "imagem" ? "Renderizando imagem…" : "Gerar render"}
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-[var(--danger)]">
          <p className="text-[var(--danger)]">{error}</p>
        </Card>
      )}

      {result && (
        <Card className="space-y-4">
          {result.imagem && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg">Render gerado</h3>
                <a href={result.imagem} download="render.png" className="text-sm text-[var(--accent)] hover:underline">
                  Baixar
                </a>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result.imagem} alt="Render gerado" className="w-full rounded-md border border-[var(--border)]" />
            </div>
          )}
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Prompt</h3>
            <CopyButton text={result.prompt} />
          </div>
          <pre className="whitespace-pre-wrap text-sm text-[var(--text)]">{result.prompt}</pre>
          {result.variacoes.length > 0 && (
            <div>
              <h4 className="text-sm text-[var(--text-muted)] mb-2">Dicas de variação</h4>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                {result.variacoes.map((v, i) => <li key={i}>{v}</li>)}
              </ul>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
