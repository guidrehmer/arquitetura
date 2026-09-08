# Plano de Implementação do Modo "Preservar Estrutura" no Render

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: Use aisten-code:subagent-driven-development (recomendado) ou aisten-code:executing-plans para implementar este plano tarefa por tarefa. Os passos usam sintaxe de checkbox (`- [ ]`) para rastreamento.

**Objetivo:** Quando há imagem de referência no Render, gerar a imagem a partir de uma instrução de preservação (mantém ângulo/geometria/materiais/cores) em vez do prompt criativo, melhorando a fidelidade à foto original.

**Arquitetura:** Função pura `buildPreservationInstruction` em `lib/llm/gemini.ts`; o `RenderModule` ramifica no submit: com referência usa a instrução de preservação e pula a chamada ao Claude; sem referência mantém o fluxo atual. A rota `/api/render-image` não muda.

**Stack Tecnológica:** Next.js 16 + TypeScript, Vitest.

---

## Estrutura de Arquivos

```
lib/llm/gemini.ts                 # (mod) + PRESERVATION_PREAMBLE e buildPreservationInstruction
modules/render/types.ts           # (mod) + ajustes?: string em RenderInput
modules/render/RenderModule.tsx   # (mod) campo "Ajustes" + ramificação no submit
tests/llm/gemini.test.ts          # (mod) + testes da instrução de preservação
```

---

### Tarefa 1: `buildPreservationInstruction` (TDD)

**Arquivos:**
- Modificar: `lib/llm/gemini.ts`
- Modificar: `tests/llm/gemini.test.ts`

- [ ] **Passo 1: Acrescente os testes (no fim do arquivo de teste existente)**

```ts
// adicionar em tests/llm/gemini.test.ts
import { buildPreservationInstruction } from "@/lib/llm/gemini";

describe("buildPreservationInstruction", () => {
  it("sem ajustes nem detalhes contém as diretivas de preservação", () => {
    const out = buildPreservationInstruction();
    expect(out).toContain("DESTE MESMO ambiente");
    expect(out).toContain("NÃO troque materiais");
    expect(out).not.toContain("Ajustes solicitados");
    expect(out).not.toContain("Detalhes:");
  });

  it("inclui os ajustes quando fornecidos", () => {
    const out = buildPreservationInstruction("manter paredes brancas");
    expect(out).toContain("Ajustes solicitados: manter paredes brancas.");
  });

  it("inclui os detalhes quando fornecidos", () => {
    const out = buildPreservationInstruction(undefined, "piso de madeira");
    expect(out).toContain("Detalhes: piso de madeira.");
  });

  it("ignora strings vazias", () => {
    const out = buildPreservationInstruction("   ", "");
    expect(out).not.toContain("Ajustes solicitados");
    expect(out).not.toContain("Detalhes:");
  });
});
```

- [ ] **Passo 2: Execute e confirme a falha**

Execute: `npx vitest run tests/llm/gemini.test.ts`
Esperado: FALHA (`buildPreservationInstruction` não exportada).

- [ ] **Passo 3: Implemente (acrescente ao fim de `lib/llm/gemini.ts`)**

```ts
// adicionar ao fim de lib/llm/gemini.ts
export const PRESERVATION_PREAMBLE =
  "Gere um render fotorrealista DESTE MESMO ambiente. Preserve fielmente o ângulo " +
  "de câmera, o enquadramento, a geometria, o layout, as proporções, os materiais e " +
  "cores existentes (por exemplo, paredes de tijolo branco pintado), os móveis e suas " +
  "posições, e textos/letreiros visíveis. NÃO troque materiais, NÃO adicione nem " +
  "remova elementos. Apenas eleve o realismo: qualidade de texturas, iluminação " +
  "natural coerente, sombras suaves e acabamento fotográfico.";

export function buildPreservationInstruction(ajustes?: string, detalhes?: string): string {
  let out = PRESERVATION_PREAMBLE;
  if (ajustes && ajustes.trim()) out += `\n\nAjustes solicitados: ${ajustes.trim()}.`;
  if (detalhes && detalhes.trim()) out += `\n\nDetalhes: ${detalhes.trim()}.`;
  return out;
}
```

- [ ] **Passo 4: Execute e confirme que passa**

Execute: `npx vitest run tests/llm/gemini.test.ts`
Esperado: PASSA (5 anteriores + 4 novos = 9).

- [ ] **Passo 5: Commite**

```bash
git add lib/llm/gemini.ts tests/llm/gemini.test.ts
git commit -m "feat: buildPreservationInstruction para image-to-image fiel"
```

---

### Tarefa 2: Campo `ajustes` no tipo do Render

**Arquivos:**
- Modificar: `modules/render/types.ts`

- [ ] **Passo 1: Acrescentar o campo**

Substitua o conteúdo de `modules/render/types.ts` por:

```ts
// modules/render/types.ts
import type { AspectRatio } from "@/lib/llm/gemini";

export type RenderInput = {
  ambiente: string;
  estilo: string;
  iluminacao: string;
  formato: "ChatGPT" | "Midjourney" | "Gemini" | "Stable Diffusion";
  detalhes: string;
  aspectRatio: AspectRatio;
  ajustes?: string;
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
  imagem?: string;     // data URL pronta para <img src>
};
```

- [ ] **Passo 2: Verifique o typecheck**

Execute: `npx tsc --noEmit`
Esperado: sem novos erros (campo opcional não quebra o uso atual).

- [ ] **Passo 3: Commite**

```bash
git add modules/render/types.ts
git commit -m "feat: campo opcional ajustes no RenderInput"
```

---

### Tarefa 3: RenderModule — campo "Ajustes" e ramificação no submit

**Arquivos:**
- Modificar: `modules/render/RenderModule.tsx`

- [ ] **Passo 1: Substituir o componente pelo conteúdo abaixo**

```tsx
// modules/render/RenderModule.tsx
"use client";
import { useState } from "react";
import { generate } from "@/lib/llm/client";
import { parseBlocks } from "@/lib/parse/blocks";
import { buildPreservationInstruction } from "@/lib/llm/gemini";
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
    detalhes: "", aspectRatio: "16:9", ajustes: "",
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
      let promptImagem: string;
      let displayPrompt: string;
      let variacoes: string[] = [];

      if (refImage) {
        // Modo preservar: instrução de fidelidade, sem chamar o Claude.
        promptImagem = buildPreservationInstruction(input.ajustes, input.detalhes);
        displayPrompt = promptImagem;
      } else {
        // Modo criar: prompt criativo do Claude (text-to-image).
        setStage("prompt");
        const text = await generate("render", input);
        const blocks = parseBlocks(text);
        displayPrompt = blocks.PROMPT ?? text;
        promptImagem = displayPrompt;
        variacoes = (blocks.VARIACOES ?? "")
          .split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean);
      }

      setStage("imagem");
      const res = await fetch("/api/render-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptImagem,
          aspectRatio: input.aspectRatio,
          referenceImage: refImage?.data,
          referenceMime: refImage?.mime,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Falha ao gerar a imagem."); return; }

      // A imagem já foi gerada (e paga na API): sempre exibe.
      setResult({
        prompt: displayPrompt, variacoes,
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
          {refImage && (
            <Field label="Ajustes (o que manter / o que mudar) — opcional">
              <textarea className={inputClass} rows={2} value={input.ajustes ?? ""} onChange={set("ajustes")}
                placeholder="Ex.: manter paredes de tijolo branco; só deixar a madeira mais realista" />
            </Field>
          )}
          <Button type="submit" disabled={loading}>
            {stage === "prompt" ? "Gerando prompt…" : stage === "imagem" ? "Renderizando imagem…" : "Gerar render"}
          </Button>
          {refImage && (
            <p className="text-xs text-[var(--text-muted)]">
              Modo preservar: a imagem manterá a estrutura da referência.
            </p>
          )}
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
            <h3 className="font-display text-lg">Prompt / instrução</h3>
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
```

- [ ] **Passo 2: Verifique typecheck, testes e build**

Execute: `npx tsc --noEmit`, depois `npm run test`, depois
`ANTHROPIC_API_KEY=x NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=a SUPABASE_SERVICE_ROLE_KEY=s npm run build`
Esperado: sem erros; testes passam (31 anteriores + 4 novos = 35); rota `/render` presente.

- [ ] **Passo 3: Commite**

```bash
git add modules/render/RenderModule.tsx
git commit -m "feat: modo preservar estrutura no Render (instrução de fidelidade + campo Ajustes)"
```

---

## Auto-revisão

- Cobertura: instrução de preservação (T1), campo ajustes (T2/T3), ramificação com/sem referência e exibição (T3), economia da chamada Claude no modo preservar (T3). Testes da instrução (T1). ✓
- Sem placeholders. Tipos consistentes (`buildPreservationInstruction`, `RenderInput.ajustes`, `AspectRatio`). ✓
