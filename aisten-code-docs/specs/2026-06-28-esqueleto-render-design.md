# Spec — Esqueleto + Proxy + Módulo Render

> Sub-projeto 1 da Plataforma de IA para Arquitetura. Estabelece o esqueleto da
> aplicação, o sistema de design, a camada de chamada ao LLM (proxy seguro) e o
> módulo "Render com IA" como padrão de referência a ser replicado nos demais.

**Data:** 2026-06-28
**Status:** Aprovado para planejamento

## Visão

Plataforma web que reúne tarefas de arquitetos/designers de interiores em módulos
de IA. Este sub-projeto entrega o shell + o primeiro módulo funcional. Os outros 5
módulos (Briefing, Precificação, Revisão Técnica, Moodboard, Marketing) reusam o
mesmo padrão e ficam fora deste escopo.

## Stack

- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **API Routes do Next** como proxy seguro — a chave `ANTHROPIC_API_KEY` vive
  apenas no servidor, nunca exposta ao cliente.
- **LLM:** Claude (Anthropic SDK).
- **Estado:** Zustand.
- **Persistência v1:** `localStorage`, atrás de uma interface isolada para troca
  futura por Supabase.

## Unidades e responsabilidades

| Unidade | Responsabilidade | Depende de |
|---|---|---|
| `app/layout` + `components/Sidebar` | Shell: sidebar fixa, navegação entre módulos, exibe saldo de tokens | design tokens |
| Design system (`globals.css` + `components/ui/*`) | Tema grafite/dourado, fonte serif display + sans body, componentes `Button`, `Card`, `Field`, `CopyButton`, `Swatch` | — |
| `lib/llm/client.ts` | Monta payload, chama `/api/generate`, trata erro/timeout no cliente | — |
| `app/api/generate/route.ts` (server) | Proxy: recebe `{module, input}`, injeta system prompt, chama Anthropic, devolve texto | `lib/prompts`, Anthropic SDK |
| `lib/prompts/` | System prompt **base** (persona arquiteto, pt-BR) + prompt específico por módulo | — |
| `modules/render/` | Form de entrada → resultado (prompt otimizado + 3 variações) com botão copiar | llm client, design system |
| `lib/credits.ts` | Saldo, débito por ação, persistência local (interface trocável) | — |

## Identidade visual

- Tema escuro: fundo grafite escuro, acento dourado/champanhe.
- Tipografia: serifada de display para títulos, sans-serif limpa para corpo.
- Layout: sidebar fixa à esquerda (navegação), conteúdo à direita.
- Cada módulo: formulário de entrada à esquerda/topo, resultado gerado abaixo,
  com botão de copiar em cada resultado.

## Módulo Render (escopo deste sub-projeto)

**Entrada:** tipo de ambiente, estilo arquitetônico, iluminação, formato de saída
(ChatGPT, Midjourney, Gemini, Stable Diffusion), detalhes livres (materiais,
cores, peças).

**Saída:** um prompt de geração de imagem otimizado e pronto para copiar + 3 dicas
de variação.

## Fluxo de dados

1. Form do Render → hook `useGenerate()`.
2. `POST /api/generate { module: "render", input }`.
3. Server injeta `basePrompt + renderPrompt`, chama Claude.
4. Resposta em **blocos rotulados** (ex.: `[PROMPT] … [VARIACOES] …`).
5. Cliente faz parse dos blocos e renderiza cada parte na UI.
6. Débito de tokens em `lib/credits` **somente em sucesso**.

### Contrato de saída (parseável)

O system prompt do Render força marcadores rotulados estáveis para o front-end
separar as partes. Mesmo princípio será aplicado ao Moodboard (cores HEX) depois.

## Comportamento, erros e testes

- **Loading** durante a geração; botão de submit desabilitado enquanto carrega.
- **Erros** (rede, 4xx/5xx, timeout, chave ausente) → mensagem clara em pt-BR na
  interface; nenhum token debitado em caso de erro.
- **Acessibilidade:** foco de teclado visível, `prefers-reduced-motion` respeitado,
  layout responsivo até mobile.
- **Testes:**
  - parser de blocos rotulados (entradas válidas e malformadas);
  - `lib/credits` (débito ocorre só em sucesso; saldo nunca negativo);
  - handler `/api/generate` com a chamada Anthropic mockada (sucesso e erro).

## Padrão de extensão (fora de escopo, mas guia o design)

Cada módulo futuro = novo `lib/prompts/<modulo>.ts` + um form em `modules/<modulo>/`
+ (quando necessário) um parser. O shell, o proxy e o design system não mudam.

## Fora de escopo neste sub-projeto

- Os outros 5 módulos.
- Sistema de tokens/persistência além do mínimo necessário para o Render.
- Banco de dados (Supabase) — apenas a interface fica preparada.
- Autenticação.
