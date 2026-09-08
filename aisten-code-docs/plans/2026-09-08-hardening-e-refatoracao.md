# Plano — Hardening, créditos server-side e refatoração dos módulos

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: aisten-code:subagent-driven-development. Frentes executadas em ordem (WS1 → WS4); cada frente termina com `npm run typecheck && npm test && npm run build` verdes e um commit.

**Objetivo:** Fechar os achados da auditoria de 2026-09-08: créditos e rate limit no servidor, política única de cobrança, parser robusto, hardening de rotas/headers/deps e tooling mínimo (lint, CI, README).

**Arquitetura:** Saldo passa a viver em `profiles.credits` e é debitado por RPC `security definer` atômica (`consume_credits`) chamada pelas rotas antes do provedor, com estorno (`refund_credits`) em falha. Cliente lê saldo de `/api/me` e das respostas das rotas. Módulos passam a usar `useFormState` + `useGeneration` + `ModuleShell`; `parseBlocks` aceita allowlist e reporta blocos ausentes.

**Stack:** Next.js 16 (App Router), TypeScript, Tailwind v4, Supabase (Auth + Postgres RLS), Vitest + Testing Library, ESLint 9 flat config, GitHub Actions.

---

## Decisões de produto tomadas neste plano

- **Custo do Render dividido**: prompt (Claude) = 5 tokens via `/api/generate`, imagem (Gemini) = 10 tokens via `/api/render-image`. Fluxo normal continua custando 15; o modo preservar (pula o Claude) custa 10. Demais módulos: custo inalterado, debitado em `/api/generate`.
- **Rate limit**: máximo 10 gerações por usuário por minuto (contadas em `generations`), aplicado dentro da RPC.
- **Política de cobrança única**: resultado gerado nunca é descartado no cliente; o débito acontece no servidor antes do provedor e é estornado se o provedor falhar.
- **Persistência leve**: input e resultado de cada módulo ficam em `sessionStorage` por slug (sobrevivem à navegação, não ao fechar a aba). Histórico server-side fica registrado em `generations` (sem tela nesta rodada).

---

## WS1 — Tooling, dependências e configuração

**Arquivos:** `package.json`, `next.config.ts`, `vitest.config.ts`, `eslint.config.mjs` (novo), `.github/workflows/ci.yml` (novo), `README.md`, `.gitignore`, `components/ui/CopyButton.tsx`, `app/(app)/*/page.tsx` (comentários), `app/(app)/page.tsx`.

- [ ] Atualizar deps: `next@16.3.4`, `@anthropic-ai/sdk@latest`, `@supabase/ssr@latest`, `@supabase/supabase-js@latest`, `@types/node@22`. Remover `vite-tsconfig-paths`. Instalar `eslint@9`, `eslint-config-next@16`, `@vitest/coverage-v8`, `@testing-library/jest-dom`. Rodar `npm audit --omit=dev` e confirmar zero high.
- [ ] `next.config.ts`: `turbopack: { root: path.resolve(".") }` e `headers()` global: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, e `Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://*.supabase.co; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'self'` (`unsafe-eval` só em dev: montar a string condicionando a `process.env.NODE_ENV`).
- [ ] `vitest.config.ts`: remover plugin de paths, usar `resolve: { tsconfigPaths: true }`; `test.setupFiles: ["./tests/setup.ts"]` (importa `@testing-library/jest-dom/vitest`); `coverage: { provider: "v8", include: ["lib/**", "app/api/**", "hooks/**", "components/**", "modules/**"] }`.
- [ ] `eslint.config.mjs` (flat) com `eslint-config-next` (core-web-vitals + typescript). Rodar `npm run lint` e corrigir tudo o que aparecer sem desabilitar regras (exceto manter o `no-img-element` do Render, que é intencional por usar data URL).
- [ ] Scripts: `lint: "eslint ."`, `typecheck: "tsc --noEmit"`, `test:watch: "vitest"`, `test:coverage: "vitest run --coverage"`.
- [ ] `.github/workflows/ci.yml`: em push/PR para `development` e `main`: node 22, `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build` com envs dummy (`ANTHROPIC_API_KEY=x NEXT_PUBLIC_SUPABASE_URL=https://x.supabase.co NEXT_PUBLIC_SUPABASE_ANON_KEY=a SUPABASE_SERVICE_ROLE_KEY=s`).
- [ ] `README.md`: reescrever — o que é, módulos, setup (`.env.example`, `supabase/schema.sql` + migrações, `npm run seed:admin`), scripts, deploy (Vercel + envs), decisões de custo/créditos.
- [ ] `.gitignore`: adicionar `.claude/`.
- [ ] `CopyButton.tsx`: envolver `writeText` em try/catch; em falha mostrar "Não foi possível copiar" por 1,5 s.
- [ ] Corrigir comentários de caminho na 1ª linha de `app/(app)/*/page.tsx` e `app/(app)/page.tsx`.
- [ ] Verificar: `npm run lint && npm run typecheck && npm test && npm run build`. Commit: `chore: tooling (eslint, ci, coverage), deps atualizadas, headers de segurança`.

## WS2 — Bibliotecas compartilhadas: parser, listas, módulos tipados

**Arquivos:** `lib/parse/blocks.ts`, `lib/parse/list.ts` (novo), `lib/modules.ts`, `lib/prompts/index.ts`, `lib/llm/client.ts`, `tests/parse/blocks.test.ts`, `tests/parse/list.test.ts` (novo), `tests/modules.test.ts` (novo).

- [ ] `lib/modules.ts`:
  ```ts
  export const MODULES = [
    { slug: "render", nome: "Render com IA", tokens: 15, habilitado: true },
    // ... demais inalterados
  ] as const satisfies readonly { slug: string; nome: string; tokens: number; habilitado: boolean }[];
  export type ModuleSlug = (typeof MODULES)[number]["slug"];
  export type ModuleDef = (typeof MODULES)[number];
  export const MODULE_SLUGS: readonly ModuleSlug[] = MODULES.map((m) => m.slug);
  export function isModuleSlug(v: unknown): v is ModuleSlug { return typeof v === "string" && (MODULE_SLUGS as readonly string[]).includes(v); }
  export function getModule(slug: ModuleSlug): ModuleDef { return MODULES.find((m) => m.slug === slug)!; }
  ```
  Custos de operação: `export const RENDER_PROMPT_COST = 5; export const RENDER_IMAGE_COST = 10;` e `export function generateCost(slug: ModuleSlug): number { return slug === "render" ? RENDER_PROMPT_COST : getModule(slug).tokens; }`.
- [ ] `lib/prompts/index.ts`: `MODULE_PROMPTS: Record<ModuleSlug, string>`; `systemPromptFor(module: string)` retorna `null` se `!isModuleSlug(module)` ou `!getModule(module).habilitado`.
- [ ] `lib/llm/client.ts`: `generate(module: ModuleSlug, input)`; resposta validada: `if (typeof data?.text !== "string") throw new Error("Resposta inválida do servidor.")`; retornar `{ text, balance?: number }` (balance vem da rota após WS3; tipar como opcional).
- [ ] `lib/parse/list.ts`: `export const toList = (raw?: string): string[] => (raw ?? "").split("\n").map((l) => l.replace(/^[-*•]\s*/, "").trim()).filter(Boolean);`
- [ ] `lib/parse/blocks.ts`: tags só em linha própria (`^\s*\**\[([A-Z_]+)\]\**\s*$` com flag `m`), tolerando `**` e espaços; parâmetro opcional `tags?: readonly string[]` — quando dado, apenas essas tags abrem bloco (colchetes como `[NBR]` no conteúdo ficam no texto); tag repetida: concatena com `\n`; remover fences ```` ``` ```` soltas no início/fim do conteúdo. Novo helper `missingBlocks(blocks, required: readonly string[]): string[]`.
- [ ] Testes novos em `blocks.test.ts` (além dos 3 existentes, que devem continuar passando): `[prompt]` minúsculo → `{}`; `**[PROMPT]**` → conteúdo sem asteriscos; `[BRIEFING]\nVer norma [NBR] e [ABNT_9050]` com allowlist `["BRIEFING","PERGUNTAS"]` → um único bloco com o texto inteiro; tag repetida concatena; tag fora da allowlist ignorada; fence removida; `missingBlocks` retorna as ausentes. `list.test.ts`: marcadores `-`, `*`, `•`, linhas vazias, `undefined`. `modules.test.ts`: `isModuleSlug`, `generateCost("render") === 5`, `generateCost("briefing") === 8`.
- [ ] Atualizar os 6 módulos apenas no que for necessário para compilar (import de `toList`, `getModule` sem `!`, `generate(...)` retornando objeto → usar `.text`). Não refatorar estrutura ainda (WS4).
- [ ] Verificar + commit: `feat: parseBlocks com allowlist e blocos ausentes; módulos tipados; toList compartilhado`.

## WS3 — Créditos server-side, rate limit e hardening das rotas

**Arquivos:** `supabase/migrations/2026-09-08_credits.sql` (novo), `supabase/schema.sql` (refletir estado final), `lib/credits/server.ts` (novo), `app/api/generate/route.ts`, `app/api/render-image/route.ts`, `app/api/me/route.ts` (novo), `app/api/admin/users/route.ts`, `scripts/seed-superadmin.ts`, `tests/api/*.test.ts`, `tests/api/admin-users.test.ts` (novo), `tests/api/me.test.ts` (novo), `tests/credits-server.test.ts` (novo).

- [ ] Migração SQL (idempotente):
  ```sql
  alter table public.profiles add column if not exists credits integer not null default 100 check (credits >= 0);
  create index if not exists profiles_created_at_idx on public.profiles (created_at);

  create table if not exists public.generations (
    id bigint generated always as identity primary key,
    user_id uuid not null references public.profiles(id) on delete cascade,
    module text not null,
    cost integer not null,
    created_at timestamptz not null default now()
  );
  create index if not exists generations_user_created_idx on public.generations (user_id, created_at desc);
  alter table public.generations enable row level security;
  create policy "usuário lê as próprias gerações" on public.generations for select using (auth.uid() = user_id);

  create or replace function public.consume_credits(p_module text, p_cost integer, p_limit_per_minute integer default 10)
  returns integer language plpgsql security definer set search_path = public as $$
  declare v_uid uuid := auth.uid(); v_recent integer; v_balance integer;
  begin
    if v_uid is null then raise exception 'unauthenticated'; end if;
    if p_cost < 0 then raise exception 'invalid_cost'; end if;
    select count(*) into v_recent from public.generations where user_id = v_uid and created_at > now() - interval '1 minute';
    if v_recent >= p_limit_per_minute then raise exception 'rate_limited'; end if;
    update public.profiles set credits = credits - p_cost where id = v_uid and credits >= p_cost returning credits into v_balance;
    if v_balance is null then raise exception 'insufficient_credits'; end if;
    insert into public.generations (user_id, module, cost) values (v_uid, p_module, p_cost);
    return v_balance;
  end $$;

  create or replace function public.refund_credits(p_cost integer)
  returns integer language plpgsql security definer set search_path = public as $$
  declare v_uid uuid := auth.uid(); v_balance integer;
  begin
    if v_uid is null then raise exception 'unauthenticated'; end if;
    update public.profiles set credits = credits + p_cost where id = v_uid returning credits into v_balance;
    return v_balance;
  end $$;

  revoke all on function public.consume_credits(text, integer, integer) from public;
  revoke all on function public.refund_credits(integer) from public;
  grant execute on function public.consume_credits(text, integer, integer) to authenticated;
  grant execute on function public.refund_credits(integer) to authenticated;
  ```
  `schema.sql` passa a conter o schema completo (profiles com `credits`, `generations`, funções). Nota no topo: "aplicar `migrations/*.sql` em ordem em bancos existentes".
- [ ] `lib/credits/server.ts`:
  ```ts
  export type ConsumeResult = { ok: true; balance: number } | { ok: false; status: 402 | 429 | 503; error: string };
  export async function consumeCredits(supabase: SupabaseLike, module: string, cost: number): Promise<ConsumeResult>
  export async function refundCredits(supabase: SupabaseLike, cost: number): Promise<void> // best-effort, loga erro
  ```
  Mapeamento: mensagem contém `insufficient_credits` → 402 "Saldo de tokens insuficiente."; `rate_limited` → 429 "Muitas gerações em pouco tempo. Aguarde um minuto."; qualquer outro erro → 503 "Serviço de créditos indisponível." (fail-closed). `SupabaseLike` = `{ rpc: (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> }`.
- [ ] `/api/generate`: `export const maxDuration = 90;` validar `isModuleSlug(body.module)` e `habilitado`; `JSON.stringify(body.input).length > 20_000` → 413 "Entrada muito longa."; `consumeCredits(supabase, module, generateCost(module))` antes do provedor; `new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 })`; em falha do provedor: `console.error("[generate]", msg)` (sem input), `refundCredits`, 502 (ou 504 se `e.name === "APIConnectionTimeoutError"`); sucesso retorna `{ text, balance }`.
- [ ] `/api/render-image`: `maxDuration = 90`; `prompt.length > 4_000` → 400; `referenceMime` ∈ `["image/png","image/jpeg","image/webp"]` quando há referência, senão 400; base64 validado por `/^[A-Za-z0-9+/]+=*$/`; chave em header `x-goog-api-key` (remover `?key=`); `fetch(..., { signal: AbortSignal.timeout(90_000) })`, `TimeoutError` → 504; `consumeCredits(supabase, "render", RENDER_IMAGE_COST)` antes; estorno em qualquer falha após o débito; sucesso `{ image, mimeType, balance }`.
- [ ] `/api/me` (GET): exige sessão; `select credits from profiles where id = user.id`; retorna `{ credits }`; erro → 503.
- [ ] `/api/admin/users`: `assertAdmin` trata `error` → 503; `DELETE` valida UUID (`/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`) e recusa 403 se o alvo `is_admin`; `POST` faz `deleteUser` (rollback) se o insert em `profiles` falhar; resposta do POST inclui `credits: 100`.
- [ ] `scripts/seed-superadmin.ts`: `listUsers({ perPage: 1000 })`.
- [ ] Testes: atualizar `generate.test.ts` e `render-image.test.ts` para mockar `rpc` (sucesso → `{data: 85, error: null}`; `insufficient_credits` → 402; `rate_limited` → 429; falha do provedor → verifica que `refund_credits` foi chamado e status 502); novos: `me.test.ts` (401/200/503), `admin-users.test.ts` (401, 403 não-admin, 400 e-mail inválido, 409 duplicado, 400 id inválido, 403 alvo admin, 400 auto-remoção, 200), `credits-server.test.ts` (mapeamento dos 3 erros). Também 413 e módulo desabilitado em `generate.test.ts`; 400 mime/base64 e 504 timeout em `render-image.test.ts`.
- [ ] Verificar + commit: `feat: créditos e rate limit no servidor (RPC atômica), timeouts, validação de entrada e hardening do admin`.

## WS4 — Frontend: hook de geração, shell, módulos, saldo do servidor

**Arquivos:** `lib/store.ts`, `lib/credits.ts` (remover), `tests/credits.test.ts` (remover), `hooks/useFormState.ts` (novo), `hooks/useGeneration.ts` (novo), `components/ModuleShell.tsx` (novo), `components/Sidebar.tsx`, `modules/*/*Module.tsx`, `modules/*/types.ts`, `modules/revisao/RevisaoModule.tsx` (nota), `tests/hooks/useGeneration.test.tsx` (novo), `tests/components/ModuleShell.test.tsx` (novo), `tests/modules/BriefingModule.test.tsx` (novo).

- [ ] `lib/store.ts`: `{ balance: number | null; setBalance(n); refreshBalance(): Promise<void> }` — `refreshBalance` faz `fetch("/api/me")` e `setBalance(data.credits)`; em falha mantém `null`. Sem `charge`. Sidebar mostra "—" enquanto `null`. Remover `lib/credits.ts` e seu teste.
- [ ] `hooks/useFormState.ts`: `useFormState<T extends object>(initial: T)` → `{ input, setInput, set(k) }`.
- [ ] `hooks/useGeneration.ts`:
  ```ts
  export function useGeneration<TInput extends Record<string, unknown>, TResult>(opts: {
    slug: ModuleSlug; tags: readonly string[]; required: readonly string[];
    toResult: (blocks: Record<string, string>, raw: string) => TResult;
  }): { run(input: TInput): Promise<void>; loading; error: string | null; result: TResult | null; missing: string[]; cost: number; reset(): void }
  ```
  `run`: `generate(slug, input)` → `parseBlocks(text, tags)` → `setResult(toResult(...))`, `setMissing(missingBlocks(blocks, required))`, `setBalance(balance)` se vier. Erros de `generate` viram `error` (mensagens 402/429 já vêm em pt-BR da rota). Persistência: `result` e `missing` salvos em `sessionStorage` sob `gen:<slug>` (try/catch) e restaurados no mount. Não existe pré-checagem de saldo no cliente (servidor decide).
- [ ] `components/ModuleShell.tsx`: props `{ title, subtitle, cost, hint, loading, error, missing, result: ReactNode | null, children }` — renderiza header, `EmptyHint` quando `!result && !loading`, `Card` com o form (`children`), `Card` de erro com `role="alert"`, aviso `role="status"` "Resposta incompleta: faltou X, Y" quando `missing.length`, e `Card` de resultado.
- [ ] Refatorar briefing, precificacao, revisao, moodboard, marketing para `useFormState` + `useGeneration` + `ModuleShell` (tags/required por módulo a partir dos prompts: briefing `[BRIEFING,PERGUNTAS]` req `BRIEFING`; precificacao `[TABELA,TOTAL,JUSTIFICATIVA,PAGAMENTO]` req `TABELA`; revisao `[PROBLEMAS,ATENCAO,SUGESTOES,PARECER,NOTA]` req `PARECER`; moodboard `[PALETA,CONCEITO,MATERIAIS,REFERENCIAS,TEXTURAS,PROMPT]` req `PALETA,CONCEITO`; marketing `[LEGENDA,LEGENDA_B,STORIES,HASHTAGS,DICA_IMAGEM]` req `LEGENDA`). Campos do formulário inalterados. Revisão: exibir `nota` só se `/^(10|[0-9])$/`.
- [ ] Render: usa `useFormState` + `ModuleShell`; submit próprio em dois estágios. Sem referência: `generate("render", input)` → `setResult({ prompt, variacoes })` **antes** de chamar a imagem; se a imagem falhar, o prompt fica exibido e o erro aparece. Com referência: instrução de preservação, só imagem. `setBalance` com o `balance` de cada resposta. Texto de custo: "Custo: 15 tokens (10 no modo preservar)". Persistir em `sessionStorage` `gen:render` sem a imagem base64 (só prompt/variações) para não estourar a cota.
- [ ] Sidebar: `refreshBalance()` no mount (já existe o efeito); mostrar `balance ?? "—"`.
- [ ] Testes (Testing Library + jsdom): `useGeneration` — mock de `generate` resolvendo texto com blocos → `result` preenchido, `missing` calculado, `setBalance` chamado; `generate` rejeitando → `error` e `result` inalterado; restaura de `sessionStorage`. `ModuleShell` — hint quando sem resultado, `role="alert"` no erro, `role="status"` em missing. `BriefingModule` — preenche campos, submete, mostra resultado (mock de `generate`).
- [ ] Verificar + commit: `refactor: useGeneration + ModuleShell nos módulos; saldo lido do servidor; persistência em sessionStorage`.

---

## Ordem de deploy

1. Aplicar `supabase/migrations/2026-09-08_credits.sql` no projeto Supabase (SQL Editor) — **antes** do deploy, senão as rotas respondem 503.
2. `git push origin development` e `vercel deploy --prod`.
3. Smoke test: login, saldo visível na sidebar, uma geração de briefing debita 8, tentativa 11 em 1 minuto → 429.
