# Spec — Autenticação + Admin de Usuários

> Adiciona controle de acesso à plataforma: tela de login que só permite usuários
> cadastrados, e uma tela de admin (restrita ao superadmin) para cadastrar e
> remover quem pode acessar.

**Data:** 2026-06-29
**Status:** Aprovado para planejamento

## Objetivo

Hoje a aplicação é pública (qualquer pessoa com o link acessa os 6 módulos). Esta
entrega introduz autenticação por email/senha: só usuários previamente cadastrados
entram, e apenas um superadmin gerencia esses cadastros.

## Decisões de produto

- **Admin:** um único **superadmin** (a conta do dono). Apenas ele acessa `/admin`.
  Usuários comuns só usam os módulos.
- **Tokens:** fora de escopo. O sistema de créditos atual (localStorage por
  navegador) permanece **intocado**.
- **Sem auto-cadastro:** usuários são criados exclusivamente pelo superadmin.

## Stack adicionada

- **Supabase** — Auth (email/senha, sessões, hash de senha) + Postgres gerenciado.
- Libs: `@supabase/supabase-js`, `@supabase/ssr`.
- Motivo: usar o Supabase Auth pronto (em vez de implementar sessão/criptografia
  manualmente) é mais robusto e é o padrão do projeto. Persistência de usuários
  precisa ser no servidor — `localStorage` (por navegador) não serve para login.

## Modelo de dados

- `auth.users` — gerenciado pelo Supabase. Credenciais; senha com hash.
- `public.profiles`:
  - `id uuid` — PK, FK para `auth.users.id` (on delete cascade).
  - `email text`.
  - `is_admin boolean` — default `false`.
- **RLS habilitada** em `profiles`:
  - SELECT: um usuário lê o próprio perfil; o superadmin lê todos.
  - INSERT/UPDATE/DELETE: somente via service role (operações de admin no servidor).

## Unidades e responsabilidades

| Unidade | Responsabilidade |
|---|---|
| `lib/supabase/client.ts` | Cliente Supabase para o browser (anon key) |
| `lib/supabase/server.ts` | Cliente Supabase no servidor com cookies (`@supabase/ssr`) |
| `lib/supabase/admin.ts` | Cliente com service role (somente server) p/ operações de admin |
| `lib/auth/guards.ts` | Funções puras: `requireUser`, `requireAdmin` (lógica de decisão testável) |
| `middleware.ts` | Protege rotas; redireciona não autenticados p/ `/login` e não-admin de `/admin` |
| `app/login/page.tsx` | Tela de login (email + senha) |
| `app/admin/page.tsx` | Lista de usuários + form de cadastro + remoção (só superadmin) |
| `app/api/admin/users/route.ts` | POST cria usuário (service role); DELETE remove usuário — valida que o chamador é admin |
| `components/Sidebar.tsx` (mod.) | Mostra email logado, link Admin (se admin) e botão Sair |
| `scripts/seed-superadmin.ts` | Cria o superadmin a partir de env vars (idempotente) |

## Fluxo de acesso

1. Visitante sem sessão acessa qualquer rota protegida → `middleware` redireciona
   para `/login`.
2. `/login`: email+senha → `supabase.auth.signInWithPassword`. Sucesso → cookie de
   sessão (via `@supabase/ssr`) e redireciona para `/render`. Falha → mensagem
   pt-BR "Credenciais inválidas".
3. Rotas dos módulos (`/render`, `/briefing`, `/precificacao`, `/revisao`,
   `/moodboard`, `/marketing`) exigem sessão.
4. `/admin` exige sessão **e** `is_admin = true`; caso contrário redireciona para
   `/render`.
5. Logout: botão na sidebar → `supabase.auth.signOut` → `/login`.

## Admin — cadastro e remoção

- **Cadastrar:** form (email + senha). `POST /api/admin/users` valida que o
  chamador é admin, então usa a service role para `auth.admin.createUser`
  (`email_confirm: true`) e insere o `profiles`. Erros: email já cadastrado, senha
  curta, email inválido → mensagem pt-BR.
- **Remover:** `DELETE /api/admin/users` com o id → `auth.admin.deleteUser`
  (cascata remove o profile). O superadmin não pode remover a si mesmo.
- **Listar:** a página lê `profiles` (via sessão do superadmin / RLS).

## Superadmin (seed obrigatório)

- Criado por `scripts/seed-superadmin.ts` a partir de `SUPERADMIN_EMAIL` e
  `SUPERADMIN_PASSWORD` (env). Cria o usuário no Auth e o profile com
  `is_admin = true`. Idempotente: se já existir, não duplica.
- A senha do superadmin nunca aparece no código nem em logs.

## Tratamento de erros

- Login inválido, acesso negado a `/admin`, email duplicado, senha abaixo do mínimo
  (8 caracteres), e falhas de rede com Supabase → todas com mensagem clara em pt-BR
  na interface. Nenhuma operação de admin executa se o chamador não for admin
  (verificado no servidor, não só na UI).

## Testes

- `lib/auth/guards.ts`: `requireUser`/`requireAdmin` com sessão ausente, usuário
  comum e admin.
- Validação do endpoint `POST /api/admin/users`: rejeita chamador não-admin (403),
  email inválido (400), senha curta (400); aceita entrada válida (com Supabase
  admin mockado).
- Lógica de redirecionamento do middleware (na parte pura/testável da decisão).

## Variáveis de ambiente (novas)

Configurar em `.env.local` e no Vercel:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (somente servidor — nunca exposta ao cliente)
- `SUPERADMIN_EMAIL` (sugestão: gui.drehmer@gmail.com)
- `SUPERADMIN_PASSWORD`

## Fora de escopo

- Saldo de tokens por usuário (continua em localStorage como hoje).
- Recuperação/reset de senha por email.
- Auto-cadastro / convites por email.
- Perfis/roles além de `is_admin`.
