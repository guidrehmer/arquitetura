# Atelier IA

Plataforma de IA para arquitetos e designers de interiores. Reúne, em uma única interface, seis módulos que aceleram o dia a dia do escritório: render de ambientes, briefing com o cliente, precificação por m², revisão técnica, moodboard/paleta e conteúdo para redes sociais.

Os textos são gerados pelo Claude (Anthropic) via `/api/generate`; as imagens do Render são geradas pelo Gemini (Google AI Studio) via `/api/render-image`. Login e perfis ficam no Supabase, e há um painel admin para gestão de usuários.

## Módulos

Cada geração consome tokens do saldo do usuário. Os custos estão em `lib/modules.ts`:

| Módulo | Rota | Custo (tokens) | O que faz |
|---|---|---|---|
| Render com IA | `/render` | 15 | Gera a imagem do ambiente a partir da descrição (e, opcionalmente, de uma foto de referência preservando a estrutura) |
| Briefing Inteligente | `/briefing` | 8 | Transforma as respostas do cliente em um documento de briefing estruturado |
| Precificação por m² | `/precificacao` | 6 | Estima honorários e custos a partir de área, escopo e padrão |
| Revisão Técnica | `/revisao` | 8 | Emite parecer técnico sobre um projeto/descritivo |
| Moodboard & Paleta | `/moodboard` | 7 | Gera conceito visual e paleta de cores |
| Marketing & Posts | `/marketing` | 6 | Gera legendas, stories e hashtags para o escritório |

## Stack

- **Next.js 16** (App Router, Turbopack, `proxy.ts` para proteção de rotas) + **React 19** + **TypeScript**
- **Tailwind CSS v4** e fontes self-hosted via `next/font` (Playfair Display e Inter)
- **Supabase** (Auth, Postgres com RLS) via `@supabase/ssr` e `@supabase/supabase-js`
- **Anthropic SDK** (`@anthropic-ai/sdk`) para texto e **Gemini** (`gemini-3.1-flash-image-preview`) para imagem
- **Zustand** para estado do cliente
- **Vitest** + Testing Library (+ jest-dom) para testes; **ESLint 9** com `eslint-config-next`
- **GitHub Actions** para CI; deploy na **Vercel**

## Setup local

Requisitos: Node 22 e npm.

1. Instale as dependências:

   ```bash
   npm ci
   ```

2. Copie o exemplo de variáveis de ambiente e preencha:

   ```bash
   cp .env.example .env.local
   ```

   | Variável | Onde obter | Uso |
   |---|---|---|
   | `ANTHROPIC_API_KEY` | [console.anthropic.com](https://console.anthropic.com) → API Keys | Geração de texto (só no servidor) |
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL | Cliente e servidor |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon public | Cliente e servidor |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role | Só no servidor (admin, seed) |
   | `GOOGLE_API_KEY` | [aistudio.google.com](https://aistudio.google.com) → Get API key | Geração de imagem (só no servidor) |
   | `SUPERADMIN_EMAIL` / `SUPERADMIN_PASSWORD` | Você define | Usados apenas pelo script de seed |

   Nunca exponha `ANTHROPIC_API_KEY`, `GOOGLE_API_KEY` ou `SUPABASE_SERVICE_ROLE_KEY` ao cliente. `.env*` é ignorado pelo git (exceto `.env.example`).

3. Crie o banco no Supabase. No **SQL Editor** do projeto, execute `supabase/schema.sql` e, em seguida, os arquivos de `supabase/migrations/*.sql` em ordem de nome (quando existirem).

4. Crie o superadmin (idempotente; usa `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` do `.env.local`):

   ```bash
   npm run seed:admin
   ```

5. Rode o servidor de desenvolvimento e acesse [http://localhost:3000](http://localhost:3000):

   ```bash
   npm run dev
   ```

## Scripts npm

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção |
| `npm start` | Serve o build de produção |
| `npm run lint` | ESLint em todo o projeto |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Roda a suíte de testes uma vez |
| `npm run test:watch` | Testes em modo watch |
| `npm run test:coverage` | Testes com cobertura (V8) em `coverage/` |
| `npm run seed:admin` | Cria/atualiza o superadmin no Supabase |

### Testes e lint

```bash
npm run lint && npm run typecheck && npm test
```

Os testes ficam em `tests/` (Vitest, ambiente jsdom, `tests/setup.ts` carrega os matchers do jest-dom). A cobertura considera `lib/`, `app/api/`, `hooks/`, `components/` e `modules/`.

## CI

`.github/workflows/ci.yml` roda em `push` e `pull_request` para `development` e `main`: `npm ci` → lint → typecheck → testes → build. O build usa envs fictícias apenas para compilar; nenhuma chave real é necessária no CI.

## Deploy na Vercel

1. Importe o repositório na Vercel (framework detectado: Next.js).
2. Em **Settings → Environment Variables**, cadastre: `ANTHROPIC_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` e `GOOGLE_API_KEY`.
3. No Supabase, adicione a URL do deploy em **Authentication → URL Configuration** (Site URL / Redirect URLs).

A pasta `.vercel/` (link local com o projeto) é ignorada pelo git.

Headers de segurança (CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) são aplicados a todas as rotas em `next.config.ts`.

## Estrutura de pastas

```
app/
  (app)/            # área autenticada: layout com Sidebar + páginas dos módulos e /admin
  api/
    generate/       # POST → Claude (texto) — exige sessão; debita créditos
    render-image/   # POST → Gemini (imagem) — exige sessão; debita créditos
    me/             # GET → saldo do usuário logado
    admin/users/    # gestão de usuários (admin)
  login/            # tela de login
components/         # Sidebar, ModuleShell e componentes de UI (Button, Card, Field, CopyButton…)
hooks/              # useGeneration (ciclo de geração) e useFormState
lib/
  auth/             # guards de sessão/admin e validações
  credits/server.ts # débito/estorno de créditos via RPC (servidor)
  llm/              # clientes Claude e Gemini
  parse/            # parsers das respostas (blocos, listas, paleta)
  prompts/          # system prompts por módulo
  supabase/         # clientes browser/server/admin
  modules.ts        # catálogo de módulos e custos
  session.ts        # persistência do último resultado em sessionStorage
  store.ts          # saldo espelhado do servidor (Zustand)
modules/            # um diretório por módulo (UI + types)
proxy.ts            # proteção de rotas (equivalente ao antigo middleware)
scripts/            # seed do superadmin
supabase/           # schema.sql (+ migrations/)
tests/              # testes Vitest
```

## Créditos e limites

- O saldo de cada usuário vive na coluna `profiles.credits` no Supabase; o cliente apenas exibe o valor.
- Antes de chamar o provedor (Claude ou Gemini), a rota de API debita o custo do módulo no servidor por meio de uma RPC atômica no Postgres. Se o saldo for insuficiente, a geração é recusada e nada é chamado.
- Se a chamada ao provedor falhar, o débito é estornado.
- Há um limite de 10 gerações por minuto por usuário.
