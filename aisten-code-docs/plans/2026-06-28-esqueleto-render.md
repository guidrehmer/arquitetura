# Plano de Implementação de Esqueleto + Proxy + Módulo Render

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: Use aisten-code:subagent-driven-development (recomendado) ou aisten-code:executing-plans para implementar este plano tarefa por tarefa. Os passos usam sintaxe de checkbox (`- [ ]`) para rastreamento.

**Objetivo:** Entregar o shell da plataforma (sidebar + design system grafite/dourado), a camada de proxy seguro para a API da Anthropic e o módulo "Render com IA" totalmente funcional como padrão de referência.

**Arquitetura:** Next.js App Router. A UI cliente chama uma API Route do Next (`/api/generate`), que é a única parte que conhece a `ANTHROPIC_API_KEY`. O servidor injeta um system prompt base + específico do módulo, chama o Claude e devolve texto em blocos rotulados que o cliente faz parse. Estado leve com Zustand; créditos e persistência atrás de interfaces trocáveis (localStorage hoje, Supabase depois).

**Stack Tecnológica:** Next.js (App Router) + TypeScript + Tailwind CSS, Zustand, `@anthropic-ai/sdk`, Vitest + Testing Library.

---

## Estrutura de Arquivos

```
app/
  layout.tsx              # shell: sidebar + área de conteúdo, fontes, providers
  page.tsx                # redireciona para /render
  globals.css             # design tokens (cores, fontes), base Tailwind
  render/page.tsx         # monta o módulo Render
  api/generate/route.ts   # PROXY seguro -> Anthropic
components/
  Sidebar.tsx             # navegação entre módulos + saldo de tokens
  ui/Button.tsx
  ui/Card.tsx
  ui/Field.tsx            # label + input/select/textarea
  ui/CopyButton.tsx
lib/
  llm/client.ts           # generate() do lado cliente: fetch + erro/timeout
  prompts/base.ts         # system prompt base (persona, pt-BR)
  prompts/render.ts       # system prompt específico do Render
  parse/blocks.ts         # parser de blocos rotulados [TAG]...
  credits.ts              # saldo + débito (só em sucesso), localStorage
  store.ts                # store Zustand (saldo, status de geração)
modules/
  render/RenderModule.tsx # form + resultado + copiar
  render/types.ts         # RenderInput, RenderResult
tests/
  parse/blocks.test.ts
  credits.test.ts
  api/generate.test.ts
```

Os módulos a navegar ficam declarados num único `lib/modules.ts` (lista de `{slug, nome, icone, tokens}`) para a Sidebar e futuras páginas reusarem. Apenas `render` está habilitado; os outros 5 aparecem como "em breve" (desabilitados) para validar o padrão de navegação sem implementá-los.

---

### Tarefa 1: Catálogo de módulos e design tokens

**Arquivos:**
- Criar: `lib/modules.ts`
- Modificar: `app/globals.css`

- [ ] **Passo 1: Criar o catálogo de módulos**

```ts
// lib/modules.ts
export type ModuleDef = {
  slug: string;
  nome: string;
  tokens: number;        // custo por geração
  habilitado: boolean;
};

export const MODULES: ModuleDef[] = [
  { slug: "render", nome: "Render com IA", tokens: 5, habilitado: true },
  { slug: "briefing", nome: "Briefing Inteligente", tokens: 8, habilitado: false },
  { slug: "precificacao", nome: "Precificação por m²", tokens: 6, habilitado: false },
  { slug: "revisao", nome: "Revisão Técnica", tokens: 8, habilitado: false },
  { slug: "moodboard", nome: "Moodboard & Paleta", tokens: 7, habilitado: false },
  { slug: "marketing", nome: "Marketing & Posts", tokens: 6, habilitado: false },
];

export const getModule = (slug: string) =>
  MODULES.find((m) => m.slug === slug);
```

- [ ] **Passo 2: Definir os tokens de tema no globals.css**

Adicione ao topo de `app/globals.css` (após as diretivas `@tailwind`):

```css
:root {
  --bg: #14110f;          /* grafite escuro */
  --surface: #1d1916;
  --surface-2: #2a2420;
  --border: #3a322c;
  --text: #ece6df;
  --text-muted: #a89f95;
  --accent: #c8a667;      /* dourado/champanhe */
  --accent-strong: #d9bd84;
  --danger: #e0796b;
}

body {
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-body), system-ui, sans-serif;
}

h1, h2, h3, .font-display {
  font-family: var(--font-display), Georgia, serif;
}

@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
```

- [ ] **Passo 3: Commite**

```bash
git add lib/modules.ts app/globals.css
git commit -m "feat: catálogo de módulos e design tokens do tema"
```

---

### Tarefa 2: Parser de blocos rotulados (TDD)

**Arquivos:**
- Criar: `lib/parse/blocks.ts`
- Teste: `tests/parse/blocks.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/parse/blocks.test.ts
import { describe, it, expect } from "vitest";
import { parseBlocks } from "@/lib/parse/blocks";

describe("parseBlocks", () => {
  it("extrai blocos rotulados em maiúsculas", () => {
    const raw = "[PROMPT]\nUm render fotorrealista\n[VARIACOES]\n- A\n- B";
    expect(parseBlocks(raw)).toEqual({
      PROMPT: "Um render fotorrealista",
      VARIACOES: "- A\n- B",
    });
  });

  it("retorna objeto vazio quando não há blocos", () => {
    expect(parseBlocks("texto solto")).toEqual({});
  });

  it("faz trim do conteúdo de cada bloco", () => {
    const raw = "[PROMPT]   olá   ";
    expect(parseBlocks(raw)).toEqual({ PROMPT: "olá" });
  });
});
```

- [ ] **Passo 2: Execute o teste para verificar que falha**

Execute: `npx vitest run tests/parse/blocks.test.ts`
Esperado: FALHA com "Cannot find module '@/lib/parse/blocks'".

- [ ] **Passo 3: Escreva implementação mínima**

```ts
// lib/parse/blocks.ts
// Faz parse de texto no formato "[TAG]\nconteúdo\n[OUTRA_TAG]\n..."
// Retorna um mapa { TAG: conteúdo }. Tags são [A-Z_]+.
export function parseBlocks(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const regex = /\[([A-Z_]+)\]([\s\S]*?)(?=\n?\[[A-Z_]+\]|$)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(raw)) !== null) {
    result[m[1]] = m[2].trim();
  }
  return result;
}
```

- [ ] **Passo 4: Execute o teste para verificar que passa**

Execute: `npx vitest run tests/parse/blocks.test.ts`
Esperado: PASSA (3 testes).

- [ ] **Passo 5: Commite**

```bash
git add lib/parse/blocks.ts tests/parse/blocks.test.ts
git commit -m "feat: parser de blocos rotulados com testes"
```

---

### Tarefa 3: Camada de créditos (TDD)

**Arquivos:**
- Criar: `lib/credits.ts`
- Teste: `tests/credits.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/credits.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { createCredits } from "@/lib/credits";

// store em memória para teste (interface trocável)
function memStore() {
  let v: string | null = null;
  return {
    get: () => v,
    set: (x: string) => { v = x; },
  };
}

describe("createCredits", () => {
  let store: ReturnType<typeof memStore>;
  beforeEach(() => { store = memStore(); });

  it("inicia com o saldo padrão", () => {
    const c = createCredits(store, 100);
    expect(c.balance()).toBe(100);
  });

  it("debita quando há saldo suficiente", () => {
    const c = createCredits(store, 100);
    expect(c.debit(30)).toBe(true);
    expect(c.balance()).toBe(70);
  });

  it("não debita e mantém saldo quando insuficiente", () => {
    const c = createCredits(store, 10);
    expect(c.debit(30)).toBe(false);
    expect(c.balance()).toBe(10);
  });

  it("persiste o saldo no store", () => {
    const c = createCredits(store, 100);
    c.debit(5);
    const c2 = createCredits(store, 100); // relê do store
    expect(c2.balance()).toBe(95);
  });
});
```

- [ ] **Passo 2: Execute o teste para verificar que falha**

Execute: `npx vitest run tests/credits.test.ts`
Esperado: FALHA com "Cannot find module '@/lib/credits'".

- [ ] **Passo 3: Escreva implementação mínima**

```ts
// lib/credits.ts
// Interface de armazenamento trocável (localStorage hoje, Supabase depois).
export type CreditStore = {
  get: () => string | null;
  set: (v: string) => void;
};

export function createCredits(store: CreditStore, initial: number) {
  const read = (): number => {
    const raw = store.get();
    if (raw === null) {
      store.set(String(initial));
      return initial;
    }
    return Number(raw);
  };

  return {
    balance: () => read(),
    // Debita só se houver saldo. Retorna true em sucesso. Nunca fica negativo.
    debit: (amount: number): boolean => {
      const cur = read();
      if (cur < amount) return false;
      store.set(String(cur - amount));
      return true;
    },
  };
}

// Adaptador localStorage para uso no app (não usado nos testes).
export const localStorageStore = (key = "credits"): CreditStore => ({
  get: () => (typeof window === "undefined" ? null : localStorage.getItem(key)),
  set: (v) => { if (typeof window !== "undefined") localStorage.setItem(key, v); },
});
```

- [ ] **Passo 4: Execute o teste para verificar que passa**

Execute: `npx vitest run tests/credits.test.ts`
Esperado: PASSA (4 testes).

- [ ] **Passo 5: Commite**

```bash
git add lib/credits.ts tests/credits.test.ts
git commit -m "feat: camada de créditos com débito seguro e testes"
```

---

### Tarefa 4: System prompts (base + render)

**Arquivos:**
- Criar: `lib/prompts/base.ts`
- Criar: `lib/prompts/render.ts`

- [ ] **Passo 1: Criar o prompt base**

```ts
// lib/prompts/base.ts
export const BASE_PROMPT = `Você é um assistente especialista em arquitetura e
design de interiores. Domina o vocabulário da profissão: normas ABNT, materiais,
marcenaria, marmoraria e acabamentos. Responda sempre em português brasileiro, de
forma técnica, direta e imediatamente aplicável. Não invente normas; quando citar
uma norma, use a designação correta. Seja conciso e evite floreios.`;
```

- [ ] **Passo 2: Criar o prompt do Render**

```ts
// lib/prompts/render.ts
export const RENDER_PROMPT = `Tarefa: gerar um PROMPT de geração de imagem
otimizado para a ferramenta indicada e 3 dicas de variação.

Responda EXATAMENTE neste formato, com os marcadores em maiúsculas e nada antes
do primeiro marcador:

[PROMPT]
<um único prompt de geração de imagem, denso e específico, adequado à ferramenta
de saída informada (ChatGPT/DALL-E, Midjourney, Gemini ou Stable Diffusion).
Inclua ambiente, estilo, iluminação, materiais, cores e composição.>
[VARIACOES]
- <dica de variação 1>
- <dica de variação 2>
- <dica de variação 3>`;
```

- [ ] **Passo 3: Commite**

```bash
git add lib/prompts/base.ts lib/prompts/render.ts
git commit -m "feat: system prompts base e do módulo render"
```

---

### Tarefa 5: API Route de proxy seguro (TDD)

**Arquivos:**
- Criar: `app/api/generate/route.ts`
- Criar: `lib/prompts/index.ts`
- Teste: `tests/api/generate.test.ts`

- [ ] **Passo 1: Criar o registry de prompts por módulo**

```ts
// lib/prompts/index.ts
import { BASE_PROMPT } from "./base";
import { RENDER_PROMPT } from "./render";

const MODULE_PROMPTS: Record<string, string> = {
  render: RENDER_PROMPT,
};

export function systemPromptFor(module: string): string | null {
  const specific = MODULE_PROMPTS[module];
  if (!specific) return null;
  return `${BASE_PROMPT}\n\n${specific}`;
}
```

- [ ] **Passo 2: Escreva o teste com falha**

```ts
// tests/api/generate.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mocka o SDK da Anthropic antes de importar a rota.
const createMock = vi.fn();
vi.mock("@anthropic-ai/sdk", () => ({
  default: class {
    messages = { create: createMock };
  },
}));

import { POST } from "@/app/api/generate/route";

function req(body: unknown) {
  return new Request("http://x/api/generate", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

describe("POST /api/generate", () => {
  beforeEach(() => {
    createMock.mockReset();
    process.env.ANTHROPIC_API_KEY = "test-key";
  });

  it("retorna o texto gerado em sucesso", async () => {
    createMock.mockResolvedValue({ content: [{ type: "text", text: "[PROMPT]\nok" }] });
    const res = await POST(req({ module: "render", input: { ambiente: "sala" } }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "[PROMPT]\nok" });
  });

  it("retorna 400 para módulo desconhecido", async () => {
    const res = await POST(req({ module: "inexistente", input: {} }));
    expect(res.status).toBe(400);
  });

  it("retorna 500 quando o SDK lança erro", async () => {
    createMock.mockRejectedValue(new Error("boom"));
    const res = await POST(req({ module: "render", input: {} }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBeTruthy();
  });
});
```

- [ ] **Passo 3: Execute o teste para verificar que falha**

Execute: `npx vitest run tests/api/generate.test.ts`
Esperado: FALHA com "Cannot find module '@/app/api/generate/route'".

- [ ] **Passo 4: Escreva implementação mínima**

```ts
// app/api/generate/route.ts
import Anthropic from "@anthropic-ai/sdk";
import { systemPromptFor } from "@/lib/prompts";

export async function POST(req: Request) {
  let body: { module?: string; input?: Record<string, unknown> };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Corpo inválido." }, { status: 400 });
  }

  const system = body.module ? systemPromptFor(body.module) : null;
  if (!system) {
    return Response.json({ error: "Módulo desconhecido." }, { status: 400 });
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: "Configuração ausente: ANTHROPIC_API_KEY." },
      { status: 500 },
    );
  }

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const msg = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [
        { role: "user", content: JSON.stringify(body.input ?? {}) },
      ],
    });
    const text = msg.content
      .filter((b: { type: string }) => b.type === "text")
      .map((b: { text: string }) => b.text)
      .join("");
    return Response.json({ text });
  } catch {
    return Response.json(
      { error: "Falha ao gerar. Tente novamente." },
      { status: 500 },
    );
  }
}
```

- [ ] **Passo 5: Execute o teste para verificar que passa**

Execute: `npx vitest run tests/api/generate.test.ts`
Esperado: PASSA (3 testes).

- [ ] **Passo 6: Commite**

```bash
git add app/api/generate/route.ts lib/prompts/index.ts tests/api/generate.test.ts
git commit -m "feat: proxy seguro /api/generate com testes"
```

---

### Tarefa 6: Cliente LLM e store

**Arquivos:**
- Criar: `lib/llm/client.ts`
- Criar: `lib/store.ts`

- [ ] **Passo 1: Criar o cliente LLM**

```ts
// lib/llm/client.ts
// Chama o proxy seguro. Lança Error com mensagem pt-BR em falha.
export async function generate(
  module: string,
  input: Record<string, unknown>,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ module, input }),
    });
  } catch {
    throw new Error("Sem conexão. Verifique sua internet e tente novamente.");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error ?? "Falha ao gerar. Tente novamente.");
  }

  const data = (await res.json()) as { text: string };
  return data.text;
}
```

- [ ] **Passo 2: Criar o store Zustand**

```ts
// lib/store.ts
import { create } from "zustand";
import { createCredits, localStorageStore } from "@/lib/credits";

const INITIAL_TOKENS = 100;
const credits = createCredits(localStorageStore(), INITIAL_TOKENS);

type AppState = {
  balance: number;
  refreshBalance: () => void;
  charge: (amount: number) => boolean; // debita; false se insuficiente
};

export const useApp = create<AppState>((set) => ({
  balance: credits.balance(),
  refreshBalance: () => set({ balance: credits.balance() }),
  charge: (amount) => {
    const ok = credits.debit(amount);
    if (ok) set({ balance: credits.balance() });
    return ok;
  },
}));
```

- [ ] **Passo 3: Commite**

```bash
git add lib/llm/client.ts lib/store.ts
git commit -m "feat: cliente LLM e store de créditos"
```

---

### Tarefa 7: Componentes de UI base

**Arquivos:**
- Criar: `components/ui/Button.tsx`
- Criar: `components/ui/Card.tsx`
- Criar: `components/ui/Field.tsx`
- Criar: `components/ui/CopyButton.tsx`

- [ ] **Passo 1: Button**

```tsx
// components/ui/Button.tsx
import { ButtonHTMLAttributes } from "react";

export function Button(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = "", ...rest } = props;
  return (
    <button
      {...rest}
      className={`rounded-md px-4 py-2 font-medium transition disabled:opacity-50
        disabled:cursor-not-allowed bg-[var(--accent)] text-[#14110f]
        hover:bg-[var(--accent-strong)] ${className}`}
    />
  );
}
```

- [ ] **Passo 2: Card**

```tsx
// components/ui/Card.tsx
import { HTMLAttributes } from "react";

export function Card(props: HTMLAttributes<HTMLDivElement>) {
  const { className = "", ...rest } = props;
  return (
    <div
      {...rest}
      className={`rounded-lg border border-[var(--border)] bg-[var(--surface)]
        p-5 ${className}`}
    />
  );
}
```

- [ ] **Passo 3: Field (label + controle)**

```tsx
// components/ui/Field.tsx
import { ReactNode } from "react";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-[var(--text-muted)]">{label}</span>
      {children}
    </label>
  );
}

export const inputClass =
  "w-full rounded-md border border-[var(--border)] bg-[var(--surface-2)] " +
  "px-3 py-2 text-[var(--text)] focus:border-[var(--accent)] outline-none";
```

- [ ] **Passo 4: CopyButton**

```tsx
// components/ui/CopyButton.tsx
"use client";
import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-sm text-[var(--accent)] hover:underline"
    >
      {copied ? "Copiado!" : "Copiar"}
    </button>
  );
}
```

- [ ] **Passo 5: Commite**

```bash
git add components/ui
git commit -m "feat: componentes de UI base (Button, Card, Field, CopyButton)"
```

---

### Tarefa 8: Sidebar e layout (shell)

**Arquivos:**
- Criar: `components/Sidebar.tsx`
- Criar: `app/layout.tsx`
- Criar: `app/page.tsx`

- [ ] **Passo 1: Sidebar**

```tsx
// components/Sidebar.tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { MODULES } from "@/lib/modules";
import { useApp } from "@/lib/store";

export function Sidebar() {
  const pathname = usePathname();
  const balance = useApp((s) => s.balance);
  const refresh = useApp((s) => s.refreshBalance);
  useEffect(() => { refresh(); }, [refresh]);

  return (
    <aside className="w-64 shrink-0 border-r border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col">
      <h1 className="font-display text-xl text-[var(--accent)] mb-6">Atelier IA</h1>
      <nav className="flex-1 space-y-1">
        {MODULES.map((m) => {
          const href = `/${m.slug}`;
          const active = pathname === href;
          return (
            <Link
              key={m.slug}
              href={m.habilitado ? href : "#"}
              aria-disabled={!m.habilitado}
              className={`block rounded-md px-3 py-2 text-sm ${
                active ? "bg-[var(--surface-2)] text-[var(--accent)]" : "text-[var(--text-muted)]"
              } ${m.habilitado ? "hover:text-[var(--text)]" : "opacity-40 pointer-events-none"}`}
            >
              {m.nome}{!m.habilitado && " · em breve"}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 rounded-md border border-[var(--border)] p-3 text-sm">
        <span className="text-[var(--text-muted)]">Saldo</span>
        <div className="font-display text-lg text-[var(--accent)]">{balance} tokens</div>
      </div>
    </aside>
  );
}
```

- [ ] **Passo 2: Layout com fontes**

```tsx
// app/layout.tsx
import "./globals.css";
import type { Metadata } from "next";
import { Playfair_Display, Inter } from "next/font/google";
import { Sidebar } from "@/components/Sidebar";

const display = Playfair_Display({ subsets: ["latin"], variable: "--font-display" });
const body = Inter({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = { title: "Atelier IA" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`}>
      <body>
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 p-6 md:p-10 max-w-4xl">{children}</main>
        </div>
      </body>
    </html>
  );
}
```

- [ ] **Passo 3: Página raiz redireciona para /render**

```tsx
// app/page.tsx
import { redirect } from "next/navigation";

export default function Home() {
  redirect("/render");
}
```

- [ ] **Passo 4: Verifique o servidor de dev**

Execute: `npm run dev` e abra `http://localhost:3000`.
Esperado: redireciona para `/render` (que dará 404 até a Tarefa 9); a sidebar com tema escuro/dourado e o saldo "100 tokens" aparecem.

- [ ] **Passo 5: Commite**

```bash
git add components/Sidebar.tsx app/layout.tsx app/page.tsx
git commit -m "feat: shell com sidebar, layout e fontes"
```

---

### Tarefa 9: Módulo Render (form + resultado)

**Arquivos:**
- Criar: `modules/render/types.ts`
- Criar: `modules/render/RenderModule.tsx`
- Criar: `app/render/page.tsx`

- [ ] **Passo 1: Tipos do Render**

```ts
// modules/render/types.ts
export type RenderInput = {
  ambiente: string;
  estilo: string;
  iluminacao: string;
  formato: "ChatGPT" | "Midjourney" | "Gemini" | "Stable Diffusion";
  detalhes: string;
};

export type RenderResult = {
  prompt: string;
  variacoes: string[];
};
```

- [ ] **Passo 2: Componente do módulo**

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
import type { RenderInput, RenderResult } from "./types";

const CUSTO = getModule("render")!.tokens;

export function RenderModule() {
  const charge = useApp((s) => s.charge);
  const [input, setInput] = useState<RenderInput>({
    ambiente: "", estilo: "", iluminacao: "", formato: "Midjourney", detalhes: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RenderResult | null>(null);

  const set = (k: keyof RenderInput) => (e: { target: { value: string } }) =>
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
      const text = await generate("render", input);
      const blocks = parseBlocks(text);
      setResult({
        prompt: blocks.PROMPT ?? text,
        variacoes: (blocks.VARIACOES ?? "")
          .split("\n").map((l) => l.replace(/^-\s*/, "").trim()).filter(Boolean),
      });
      charge(CUSTO); // debita só em sucesso
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro inesperado.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">Render com IA</h2>
        <p className="text-[var(--text-muted)]">Gere um prompt de imagem otimizado. Custo: {CUSTO} tokens.</p>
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
          <Field label="Formato de saída">
            <select className={inputClass} value={input.formato} onChange={set("formato")}>
              <option>ChatGPT</option><option>Midjourney</option>
              <option>Gemini</option><option>Stable Diffusion</option>
            </select>
          </Field>
          <Field label="Detalhes livres (materiais, cores, peças)">
            <textarea className={inputClass} rows={3} value={input.detalhes} onChange={set("detalhes")} />
          </Field>
          <Button type="submit" disabled={loading}>
            {loading ? "Gerando…" : "Gerar prompt"}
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
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg">Prompt gerado</h3>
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

- [ ] **Passo 3: Página do Render**

```tsx
// app/render/page.tsx
import { RenderModule } from "@/modules/render/RenderModule";

export default function RenderPage() {
  return <RenderModule />;
}
```

- [ ] **Passo 4: Verifique manualmente (com ANTHROPIC_API_KEY em .env.local)**

Execute: `npm run dev`, abra `/render`, preencha o form e clique em "Gerar prompt".
Esperado: aparece loading, depois o prompt + variações com botão copiar; o saldo cai de 100 para 95. Sem a chave configurada, aparece mensagem de erro clara e o saldo NÃO muda.

- [ ] **Passo 5: Commite**

```bash
git add modules/render app/render/page.tsx
git commit -m "feat: módulo Render completo (form, geração, parse, créditos)"
```

---

### Tarefa 10: Suíte de testes e verificação final

**Arquivos:**
- Modificar: `package.json` (script `test`)

- [ ] **Passo 1: Garantir script de teste**

Confirme em `package.json` o script:

```json
"scripts": { "test": "vitest run" }
```

- [ ] **Passo 2: Rode toda a suíte**

Execute: `npm run test`
Esperado: PASSA — `blocks.test.ts` (3), `credits.test.ts` (4), `generate.test.ts` (3).

- [ ] **Passo 3: Build de produção**

Execute: `npm run build`
Esperado: compila sem erros de tipo.

- [ ] **Passo 4: Commite**

```bash
git add package.json
git commit -m "chore: script de teste e verificação final do sub-projeto 1"
```

---

## Notas de configuração

- `.env.local` deve conter `ANTHROPIC_API_KEY=...` (nunca commitado; já no `.gitignore` do scaffold).
- O alias `@/*` deve apontar para a raiz do projeto em `tsconfig.json` (configurado no scaffold via new-project).
- `prefers-reduced-motion` e `:focus-visible` já tratados em `globals.css` (Tarefa 1).
