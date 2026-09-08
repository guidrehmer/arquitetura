# Plano de Implementação da Automação de Render (geração de imagem)

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: Use aisten-code:subagent-driven-development (recomendado) ou aisten-code:executing-plans para implementar este plano tarefa por tarefa. Os passos usam sintaxe de checkbox (`- [ ]`) para rastreamento.

**Objetivo:** Fazer o módulo Render gerar a imagem do render dentro da plataforma via Gemini (Nano Banana 2), além do prompt em texto, com imagem de referência opcional (image-to-image).

**Arquitetura:** Funções puras em `lib/llm/gemini.ts` montam/parseiam a chamada ao Gemini; uma rota server `/api/render-image` (chave `GOOGLE_API_KEY` só no servidor, exige sessão) faz o proxy; o `RenderModule` encadeia a chamada de prompt (Claude, já existente) com a de imagem (Gemini) e exibe ambos. Custo do Render sobe para 15 tokens, debitado só em sucesso.

**Stack Tecnológica:** Next.js 16 (App Router) + TypeScript, Gemini REST (`gemini-3.1-flash-image-preview`), Supabase (sessão), Vitest.

> **NOTA:** o app usa a API REST do Gemini via `fetch` (sem SDK novo). O JSON do v1beta usa camelCase: `inlineData`, `mimeType`, `responseModalities`. Endpoint: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent?key=...`.

---

## Estrutura de Arquivos

```
lib/llm/gemini.ts                 # buildGeminiRequest + parseGeminiResponse (puros)
app/api/render-image/route.ts     # proxy seguro p/ Gemini (sessão obrigatória)
modules/render/types.ts           # (mod) aspectRatio no input; imagem no result
modules/render/RenderModule.tsx   # (mod) upload referência, aspect ratio, 2ª chamada, exibição
lib/modules.ts                    # (mod) custo render 5 -> 15
tests/llm/gemini.test.ts
tests/api/render-image.test.ts
.env.example                      # (mod) GOOGLE_API_KEY
```

---

### Tarefa 1: Funções puras do Gemini (TDD)

**Arquivos:**
- Criar: `lib/llm/gemini.ts`
- Teste: `tests/llm/gemini.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/llm/gemini.test.ts
import { describe, it, expect } from "vitest";
import { buildGeminiRequest, parseGeminiResponse } from "@/lib/llm/gemini";

describe("buildGeminiRequest", () => {
  it("sem referência: parte de texto com aspect ratio embutido", () => {
    const body = buildGeminiRequest({ prompt: "sala minimalista", aspectRatio: "16:9" });
    expect(body.contents[0].parts).toEqual([
      { text: "sala minimalista. Aspect ratio 16:9." },
    ]);
    expect(body.generationConfig.responseModalities).toEqual(["IMAGE", "TEXT"]);
  });

  it("com referência: inclui parte inlineData antes do texto", () => {
    const body = buildGeminiRequest({
      prompt: "cozinha", aspectRatio: "3:2",
      referenceImage: "QUJD", referenceMime: "image/png",
    });
    expect(body.contents[0].parts[0]).toEqual({
      inlineData: { mimeType: "image/png", data: "QUJD" },
    });
    expect(body.contents[0].parts[1]).toEqual({ text: "cozinha. Aspect ratio 3:2." });
  });
});

describe("parseGeminiResponse", () => {
  it("extrai a imagem", () => {
    const json = { candidates: [{ content: { parts: [
      { inlineData: { mimeType: "image/png", data: "QUJD" } },
    ] } }] };
    expect(parseGeminiResponse(json)).toEqual({ ok: true, image: "QUJD", mimeType: "image/png" });
  });

  it("sem imagem (só texto) -> erro", () => {
    const json = { candidates: [{ content: { parts: [{ text: "não posso" }] } }] };
    expect(parseGeminiResponse(json)).toEqual({
      ok: false, error: "A geração não retornou imagem. Ajuste a descrição." });
  });

  it("resposta vazia -> erro", () => {
    expect(parseGeminiResponse({}).ok).toBe(false);
  });
});
```

- [ ] **Passo 2: Execute e confirme a falha**

Execute: `npx vitest run tests/llm/gemini.test.ts`
Esperado: FALHA (módulo inexistente).

- [ ] **Passo 3: Implemente**

```ts
// lib/llm/gemini.ts
export type AspectRatio = "16:9" | "3:2" | "9:16";

export type GeminiRequestInput = {
  prompt: string;
  aspectRatio: AspectRatio;
  referenceImage?: string; // base64 sem prefixo data:
  referenceMime?: string;
};

type Part = { text: string } | { inlineData: { mimeType: string; data: string } };

export function buildGeminiRequest(input: GeminiRequestInput) {
  const parts: Part[] = [];
  if (input.referenceImage) {
    parts.push({
      inlineData: {
        mimeType: input.referenceMime ?? "image/png",
        data: input.referenceImage,
      },
    });
  }
  parts.push({ text: `${input.prompt}. Aspect ratio ${input.aspectRatio}.` });
  return {
    contents: [{ parts }],
    generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
  };
}

export type ParseResult =
  | { ok: true; image: string; mimeType: string }
  | { ok: false; error: string };

export function parseGeminiResponse(json: unknown): ParseResult {
  const parts =
    (json as { candidates?: { content?: { parts?: unknown[] } }[] })
      ?.candidates?.[0]?.content?.parts ?? [];
  for (const p of parts as { inlineData?: { data: string; mimeType: string } }[]) {
    if (p.inlineData) {
      return { ok: true, image: p.inlineData.data, mimeType: p.inlineData.mimeType };
    }
  }
  return { ok: false, error: "A geração não retornou imagem. Ajuste a descrição." };
}
```

- [ ] **Passo 4: Execute e confirme que passa**

Execute: `npx vitest run tests/llm/gemini.test.ts`
Esperado: PASSA (5 testes).

- [ ] **Passo 5: Commite**

```bash
git add lib/llm/gemini.ts tests/llm/gemini.test.ts
git commit -m "feat: funções puras de request/parse do Gemini com testes"
```

---

### Tarefa 2: Rota proxy `/api/render-image` (TDD do guard)

**Arquivos:**
- Criar: `app/api/render-image/route.ts`
- Teste: `tests/api/render-image.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/api/render-image.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

let currentUser: { id: string } | null = { id: "u1" };
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: currentUser } }) },
  }),
}));

const fetchMock = vi.fn();
vi.stubGlobal("fetch", fetchMock);

import { POST } from "@/app/api/render-image/route";

function req(body: unknown) {
  return new Request("http://x/api/render-image", {
    method: "POST", body: JSON.stringify(body),
  });
}

describe("POST /api/render-image", () => {
  beforeEach(() => {
    currentUser = { id: "u1" };
    fetchMock.mockReset();
    process.env.GOOGLE_API_KEY = "k";
  });

  it("401 sem sessão", async () => {
    currentUser = null;
    const res = await POST(req({ prompt: "x", aspectRatio: "16:9" }));
    expect(res.status).toBe(401);
  });

  it("400 sem prompt", async () => {
    const res = await POST(req({ aspectRatio: "16:9" }));
    expect(res.status).toBe(400);
  });

  it("200 com imagem do Gemini", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ candidates: [{ content: { parts: [
        { inlineData: { mimeType: "image/png", data: "QUJD" } },
      ] } }] }),
    });
    const res = await POST(req({ prompt: "sala", aspectRatio: "16:9" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ image: "QUJD", mimeType: "image/png" });
  });
});
```

- [ ] **Passo 2: Execute e confirme a falha**

Execute: `npx vitest run tests/api/render-image.test.ts`
Esperado: FALHA (rota inexistente).

- [ ] **Passo 3: Implemente**

```ts
// app/api/render-image/route.ts
import { createClient } from "@/lib/supabase/server";
import { buildGeminiRequest, parseGeminiResponse, type AspectRatio } from "@/lib/llm/gemini";

const ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image-preview:generateContent";

export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return Response.json({ error: "Não autenticado." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const prompt: string = body.prompt ?? "";
  if (!prompt.trim()) return Response.json({ error: "Prompt ausente." }, { status: 400 });

  if (!process.env.GOOGLE_API_KEY) {
    return Response.json({ error: "Configuração ausente: GOOGLE_API_KEY." }, { status: 500 });
  }

  const requestBody = buildGeminiRequest({
    prompt,
    aspectRatio: (body.aspectRatio as AspectRatio) ?? "16:9",
    referenceImage: body.referenceImage,
    referenceMime: body.referenceMime,
  });

  let resp: Response;
  try {
    resp = await fetch(`${ENDPOINT}?key=${process.env.GOOGLE_API_KEY}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody),
    });
  } catch {
    return Response.json({ error: "Falha de conexão com o gerador de imagem." }, { status: 502 });
  }

  const json = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const msg = (json as { error?: { message?: string } })?.error?.message ?? "";
    const quota = resp.status === 429 || /quota/i.test(msg);
    return Response.json(
      { error: quota ? "Limite de uso atingido. Tente em instantes." : "Falha ao gerar a imagem." },
      { status: resp.status === 429 ? 429 : 502 },
    );
  }

  const parsed = parseGeminiResponse(json);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 502 });
  return Response.json({ image: parsed.image, mimeType: parsed.mimeType });
}
```

- [ ] **Passo 4: Execute e confirme que passa**

Execute: `npx vitest run tests/api/render-image.test.ts`
Esperado: PASSA (3 testes).

- [ ] **Passo 5: Commite**

```bash
git add app/api/render-image/route.ts tests/api/render-image.test.ts
git commit -m "feat: proxy seguro /api/render-image para o Gemini com testes"
```

---

### Tarefa 3: Tipos do Render e custo de tokens

**Arquivos:**
- Modificar: `modules/render/types.ts`
- Modificar: `lib/modules.ts`

- [ ] **Passo 1: Atualizar os tipos**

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
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
  imagem?: string;     // data URL pronta para <img src>
};
```

- [ ] **Passo 2: Atualizar o custo do Render**

Em `lib/modules.ts`, no item com slug `"render"`, troque `tokens: 5` por `tokens: 15`. Não altere os outros itens.

- [ ] **Passo 3: Verifique o typecheck**

Execute: `npx tsc --noEmit`
Esperado: pode acusar erro em `RenderModule.tsx` (ainda não usa `aspectRatio`) — será resolvido na Tarefa 4. Nenhum erro em `types.ts`/`modules.ts`.

- [ ] **Passo 4: Commite**

```bash
git add modules/render/types.ts lib/modules.ts
git commit -m "feat: aspectRatio e imagem nos tipos do Render; custo 15 tokens"
```

---

### Tarefa 4: RenderModule — upload, aspect ratio, geração de imagem

**Arquivos:**
- Modificar: `modules/render/RenderModule.tsx`

- [ ] **Passo 1: Substituir o componente pelo conteúdo abaixo**

```tsx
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

// Lê um File como base64 puro (sem o prefixo data:) e retorna também o mime.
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
      // 1) Prompt (Claude)
      setStage("prompt");
      const text = await generate("render", input);
      const blocks = parseBlocks(text);
      const prompt = blocks.PROMPT ?? text;
      const variacoes = (blocks.VARIACOES ?? "")
        .split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean);

      // 2) Imagem (Gemini)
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

      if (!charge(CUSTO)) { setError("Saldo de tokens insuficiente."); return; }
      setResult({
        prompt, variacoes,
        imagem: `data:${data.mimeType};base64,${data.image}`,
      });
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
```

- [ ] **Passo 2: Verifique typecheck e build**

Execute: `npx tsc --noEmit` e `npm run build`
Esperado: sem erros; rota `/api/render-image` e página `/render` presentes.

- [ ] **Passo 3: Commite**

```bash
git add modules/render/RenderModule.tsx
git commit -m "feat: módulo Render gera imagem (upload opcional, aspect ratio, download)"
```

---

### Tarefa 5: Variável de ambiente e verificação final

**Arquivos:**
- Modificar: `.env.example`

- [ ] **Passo 1: Adicionar a variável ao `.env.example`**

Acrescente ao final de `.env.example`:

```dotenv
# Google AI Studio — geração de imagem (Nano Banana 2). Só no servidor.
GOOGLE_API_KEY=sua-google-api-key
```

- [ ] **Passo 2: Suíte completa**

Execute: `npm run test`
Esperado: PASSA — os anteriores (22) + `gemini.test.ts` (5) + `render-image.test.ts` (3) = 30 testes.

- [ ] **Passo 3: Build de produção**

Execute: `ANTHROPIC_API_KEY=x NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=a SUPABASE_SERVICE_ROLE_KEY=s npm run build`
Esperado: compila; rota `/api/render-image` presente.

- [ ] **Passo 4: Commite**

```bash
git add .env.example
git commit -m "chore: GOOGLE_API_KEY no .env.example + verificação final"
```

---

## Notas de configuração (manuais)

1. Obter uma `GOOGLE_API_KEY` em https://aistudio.google.com/apikey com acesso ao modelo `gemini-3.1-flash-image-preview`.
2. Adicionar `GOOGLE_API_KEY` ao `.env.local` e às Environment Variables do Vercel (Production); refazer o deploy.
