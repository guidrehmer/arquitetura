# Plano de Implementação de Autenticação + Admin de Usuários

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: Use aisten-code:subagent-driven-development (recomendado) ou aisten-code:executing-plans para implementar este plano tarefa por tarefa. Os passos usam sintaxe de checkbox (`- [ ]`) para rastreamento.

**Objetivo:** Restringir o acesso à plataforma a usuários cadastrados, com login por email/senha e uma tela de admin (só superadmin) para cadastrar e remover usuários.

**Arquitetura:** Supabase Auth (email/senha + sessões via cookies com `@supabase/ssr`) e uma tabela `profiles` com flag `is_admin` protegida por RLS. Um `middleware.ts` protege as rotas; o `/admin` e o endpoint de criação de usuários exigem `is_admin`, verificado no servidor. Tokens permanecem em localStorage, intocados.

**Stack Tecnológica:** Next.js 16 (App Router) + TypeScript, `@supabase/supabase-js`, `@supabase/ssr`, Vitest.

> **NOTA AOS IMPLEMENTADORES:** o arquivo `AGENTS.md` deste repo avisa que esta versão do Next.js pode divergir do conhecido. Antes de escrever middleware e acesso a cookies, confira a API instalada (versão em `package.json`) e, se necessário, os docs em `node_modules/next/dist/docs/`. Os snippets abaixo usam o padrão atual do `@supabase/ssr` com `cookies()` assíncrono do Next 15+/16.

---

## Estrutura de Arquivos

```
lib/supabase/client.ts        # cliente browser (anon key)
lib/supabase/server.ts        # cliente server com cookies (@supabase/ssr)
lib/supabase/admin.ts         # cliente service role (só server)
lib/auth/guards.ts            # funções puras de decisão (requireUser/requireAdmin)
lib/auth/validate.ts          # validação pura de novo usuário (email/senha)
middleware.ts                 # proteção de rotas
app/login/page.tsx            # tela de login
app/login/LoginForm.tsx       # form client de login
app/admin/page.tsx            # página admin (server: busca usuários + guard)
app/admin/AdminPanel.tsx      # UI client: lista + cadastro + remoção
app/api/admin/users/route.ts  # POST cria / DELETE remove usuário (admin-only)
components/Sidebar.tsx        # (mod) email logado, link Admin, botão Sair
scripts/seed-superadmin.ts    # seed idempotente do superadmin via env
supabase/schema.sql           # SQL da tabela profiles + RLS (rodar no Supabase)
tests/auth/guards.test.ts
tests/auth/validate.test.ts
```

---

### Tarefa 1: Dependências e variáveis de ambiente

**Arquivos:**
- Modificar: `package.json` (deps)
- Modificar: `.env.example`
- Criar: `.env.local` (entradas vazias; não commitado)

- [ ] **Passo 1: Instalar as libs do Supabase**

Execute:
```bash
npm install @supabase/supabase-js @supabase/ssr
```

- [ ] **Passo 2: Acrescentar as variáveis ao `.env.example`**

Adicione ao final de `.env.example`:
```dotenv
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://seu-projeto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key
SUPABASE_SERVICE_ROLE_KEY=sua-service-role-key
# Seed do superadmin (usado só pelo script de seed)
SUPERADMIN_EMAIL=gui.drehmer@gmail.com
SUPERADMIN_PASSWORD=defina-uma-senha-forte
```

- [ ] **Passo 3: Refletir as mesmas chaves (vazias/placeholder) em `.env.local`**

Garanta que `.env.local` contém as mesmas chaves para desenvolvimento local (com valores reais do seu projeto Supabase). Não commitar (já coberto pelo `.gitignore`).

- [ ] **Passo 4: Commite**

```bash
git add package.json package-lock.json .env.example
git commit -m "chore: dependências do Supabase e variáveis de ambiente de auth"
```

---

### Tarefa 2: Schema do banco (profiles + RLS)

**Arquivos:**
- Criar: `supabase/schema.sql`

- [ ] **Passo 1: Escrever o SQL**

```sql
-- supabase/schema.sql
-- Perfis de usuário. id referencia auth.users.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Cada usuário lê o próprio perfil; admin lê todos.
create policy "leitura do próprio perfil ou admin"
  on public.profiles for select
  using (
    auth.uid() = id
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

-- Escrita (insert/update/delete) só pela service role (admin no servidor),
-- que ignora RLS. Nenhuma policy de escrita para usuários comuns.
```

- [ ] **Passo 2: Aplicar no Supabase**

Manual: abra o painel do Supabase → SQL Editor → cole o conteúdo de `supabase/schema.sql` → Run. (Documente isso; não há etapa automatizada.)

- [ ] **Passo 3: Commite**

```bash
git add supabase/schema.sql
git commit -m "feat: schema profiles com RLS"
```

---

### Tarefa 3: Guards de autorização (TDD)

**Arquivos:**
- Criar: `lib/auth/guards.ts`
- Teste: `tests/auth/guards.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/auth/guards.test.ts
import { describe, it, expect } from "vitest";
import { requireUser, requireAdmin } from "@/lib/auth/guards";

describe("requireUser", () => {
  it("permite quando há usuário", () => {
    expect(requireUser({ id: "1", email: "a@b.com" })).toEqual({ ok: true });
  });
  it("redireciona para /login sem usuário", () => {
    expect(requireUser(null)).toEqual({ ok: false, redirect: "/login" });
  });
});

describe("requireAdmin", () => {
  it("permite admin", () => {
    expect(requireAdmin({ id: "1", email: "a@b.com" }, { id: "1", is_admin: true }))
      .toEqual({ ok: true });
  });
  it("redireciona /login sem usuário", () => {
    expect(requireAdmin(null, null)).toEqual({ ok: false, redirect: "/login" });
  });
  it("redireciona /render para usuário comum", () => {
    expect(requireAdmin({ id: "1", email: "a@b.com" }, { id: "1", is_admin: false }))
      .toEqual({ ok: false, redirect: "/render" });
  });
});
```

- [ ] **Passo 2: Execute e confirme a falha**

Execute: `npx vitest run tests/auth/guards.test.ts`
Esperado: FALHA (módulo inexistente).

- [ ] **Passo 3: Implemente**

```ts
// lib/auth/guards.ts
export type SessionUser = { id: string; email: string } | null;
export type Profile = { id: string; is_admin: boolean } | null;
export type GuardResult = { ok: true } | { ok: false; redirect: string };

export function requireUser(user: SessionUser): GuardResult {
  return user ? { ok: true } : { ok: false, redirect: "/login" };
}

export function requireAdmin(user: SessionUser, profile: Profile): GuardResult {
  if (!user) return { ok: false, redirect: "/login" };
  if (!profile?.is_admin) return { ok: false, redirect: "/render" };
  return { ok: true };
}
```

- [ ] **Passo 4: Execute e confirme que passa**

Execute: `npx vitest run tests/auth/guards.test.ts`
Esperado: PASSA (5 testes).

- [ ] **Passo 5: Commite**

```bash
git add lib/auth/guards.ts tests/auth/guards.test.ts
git commit -m "feat: guards puros de autenticação/autorização com testes"
```

---

### Tarefa 4: Validação de novo usuário (TDD)

**Arquivos:**
- Criar: `lib/auth/validate.ts`
- Teste: `tests/auth/validate.test.ts`

- [ ] **Passo 1: Escreva o teste com falha**

```ts
// tests/auth/validate.test.ts
import { describe, it, expect } from "vitest";
import { validateNewUser } from "@/lib/auth/validate";

describe("validateNewUser", () => {
  it("aceita email válido e senha >= 8", () => {
    expect(validateNewUser({ email: "a@b.com", password: "12345678" }))
      .toEqual({ ok: true });
  });
  it("rejeita email inválido", () => {
    expect(validateNewUser({ email: "invalido", password: "12345678" }))
      .toEqual({ ok: false, error: "E-mail inválido." });
  });
  it("rejeita senha curta", () => {
    expect(validateNewUser({ email: "a@b.com", password: "123" }))
      .toEqual({ ok: false, error: "A senha deve ter ao menos 8 caracteres." });
  });
});
```

- [ ] **Passo 2: Execute e confirme a falha**

Execute: `npx vitest run tests/auth/validate.test.ts`
Esperado: FALHA (módulo inexistente).

- [ ] **Passo 3: Implemente**

```ts
// lib/auth/validate.ts
export type NewUser = { email: string; password: string };
export type ValidateResult = { ok: true } | { ok: false; error: string };

export function validateNewUser({ email, password }: NewUser): ValidateResult {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "E-mail inválido." };
  }
  if (password.length < 8) {
    return { ok: false, error: "A senha deve ter ao menos 8 caracteres." };
  }
  return { ok: true };
}
```

- [ ] **Passo 4: Execute e confirme que passa**

Execute: `npx vitest run tests/auth/validate.test.ts`
Esperado: PASSA (3 testes).

- [ ] **Passo 5: Commite**

```bash
git add lib/auth/validate.ts tests/auth/validate.test.ts
git commit -m "feat: validação de novo usuário com testes"
```

---

### Tarefa 5: Clientes Supabase (browser, server, admin)

**Arquivos:**
- Criar: `lib/supabase/client.ts`
- Criar: `lib/supabase/server.ts`
- Criar: `lib/supabase/admin.ts`

- [ ] **Passo 1: Cliente browser**

```ts
// lib/supabase/client.ts
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
```

- [ ] **Passo 2: Cliente server (cookies)**

```ts
// lib/supabase/server.ts
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Chamado de um Server Component: ignorado (o middleware renova a sessão).
          }
        },
      },
    },
  );
}
```

- [ ] **Passo 3: Cliente service role (só server)**

```ts
// lib/supabase/admin.ts
import { createClient } from "@supabase/supabase-js";

// NUNCA importar em código client. Usa a service role (ignora RLS).
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}
```

- [ ] **Passo 4: Verifique o typecheck**

Execute: `npx tsc --noEmit`
Esperado: sem novos erros.

- [ ] **Passo 5: Commite**

```bash
git add lib/supabase
git commit -m "feat: clientes Supabase (browser, server, admin)"
```

---

### Tarefa 6: Middleware de proteção de rotas

**Arquivos:**
- Criar: `middleware.ts`

> Confirme a assinatura de middleware da versão instalada do Next antes de escrever (ver NOTA no topo). O padrão abaixo é o recomendado pelo `@supabase/ssr`.

- [ ] **Passo 1: Implemente o middleware**

```ts
// middleware.ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { requireUser, requireAdmin } from "@/lib/auth/guards";

const PUBLIC_PATHS = ["/login"];

export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => req.cookies.set(name, value));
          res = NextResponse.next({ request: req });
          cookiesToSet.forEach(({ name, value, options }) =>
            res.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();
  const path = req.nextUrl.pathname;
  const sessionUser = user ? { id: user.id, email: user.email ?? "" } : null;

  if (PUBLIC_PATHS.includes(path)) return res;

  const userCheck = requireUser(sessionUser);
  if (!userCheck.ok) {
    return NextResponse.redirect(new URL(userCheck.redirect, req.url));
  }

  if (path.startsWith("/admin")) {
    const { data: profile } = await supabase
      .from("profiles").select("id, is_admin").eq("id", user!.id).single();
    const adminCheck = requireAdmin(sessionUser, profile ?? null);
    if (!adminCheck.ok) {
      return NextResponse.redirect(new URL(adminCheck.redirect, req.url));
    }
  }

  return res;
}

export const config = {
  // Protege tudo, exceto estáticos e a rota de geração (que tem sua própria proteção).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/).*)"],
};
```

- [ ] **Passo 2: Verifique o build**

Execute: `npm run build`
Esperado: compila sem erros; o middleware aparece no output.

- [ ] **Passo 3: Commite**

```bash
git add middleware.ts
git commit -m "feat: middleware de proteção de rotas (login + admin)"
```

---

### Tarefa 7: Tela de login

**Arquivos:**
- Criar: `app/login/LoginForm.tsx`
- Criar: `app/login/page.tsx`

- [ ] **Passo 1: Form de login (client)**

```tsx
// app/login/LoginForm.tsx
"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setError("Credenciais inválidas.");
      return;
    }
    router.push("/render");
    router.refresh();
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <Card className="w-full max-w-sm space-y-5">
        <h1 className="font-display text-2xl text-[var(--accent)]">Atelier IA</h1>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="E-mail">
            <input className={inputClass} type="email" value={email}
              onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Senha">
            <input className={inputClass} type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} required />
          </Field>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <Button type="submit" disabled={loading} className="w-full">
            {loading ? "Entrando…" : "Entrar"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
```

- [ ] **Passo 2: Página de login (sem sidebar)**

```tsx
// app/login/page.tsx
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return <LoginForm />;
}
```

- [ ] **Passo 3: Verifique o build**

Execute: `npm run build`
Esperado: rota `/login` presente.

- [ ] **Passo 4: Commite**

```bash
git add app/login
git commit -m "feat: tela de login"
```

---

### Tarefa 8: Endpoint admin de usuários (POST/DELETE)

**Arquivos:**
- Criar: `app/api/admin/users/route.ts`

> Este endpoint NÃO é coberto pelo matcher do middleware (exclui `api/`); por isso ele mesmo valida que o chamador é admin, no servidor.

- [ ] **Passo 1: Implemente o handler**

```ts
// app/api/admin/users/route.ts
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { validateNewUser } from "@/lib/auth/validate";

async function assertAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false as const, status: 401, error: "Não autenticado." };
  const { data: profile } = await supabase
    .from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) {
    return { ok: false as const, status: 403, error: "Acesso negado." };
  }
  return { ok: true as const, userId: user.id };
}

export async function POST(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await req.json().catch(() => ({}));
  const valid = validateNewUser({ email: body.email ?? "", password: body.password ?? "" });
  if (!valid.ok) return Response.json({ error: valid.error }, { status: 400 });

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: body.email, password: body.password, email_confirm: true,
  });
  if (error) {
    const dup = error.message.toLowerCase().includes("already");
    return Response.json(
      { error: dup ? "E-mail já cadastrado." : "Falha ao criar usuário." },
      { status: dup ? 409 : 500 },
    );
  }
  const { error: pErr } = await admin.from("profiles")
    .insert({ id: data.user.id, email: body.email, is_admin: false });
  if (pErr) return Response.json({ error: "Falha ao salvar perfil." }, { status: 500 });

  return Response.json({ id: data.user.id, email: body.email });
}

export async function DELETE(req: Request) {
  const guard = await assertAdmin();
  if (!guard.ok) return Response.json({ error: guard.error }, { status: guard.status });

  const body = await req.json().catch(() => ({}));
  if (!body.id) return Response.json({ error: "id ausente." }, { status: 400 });
  if (body.id === guard.userId) {
    return Response.json({ error: "Você não pode remover a si mesmo." }, { status: 400 });
  }
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(body.id);
  if (error) return Response.json({ error: "Falha ao remover usuário." }, { status: 500 });
  return Response.json({ ok: true });
}
```

- [ ] **Passo 2: Verifique o typecheck/build**

Execute: `npx tsc --noEmit` e `npm run build`
Esperado: sem erros; rota `/api/admin/users` presente.

- [ ] **Passo 3: Commite**

```bash
git add app/api/admin/users/route.ts
git commit -m "feat: endpoint admin para criar/remover usuários (admin-only)"
```

---

### Tarefa 9: Página de admin (lista + cadastro + remoção)

**Arquivos:**
- Criar: `app/admin/AdminPanel.tsx`
- Criar: `app/admin/page.tsx`

- [ ] **Passo 1: Painel client**

```tsx
// app/admin/AdminPanel.tsx
"use client";
import { useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Field, inputClass } from "@/components/ui/Field";

type UserRow = { id: string; email: string; is_admin: boolean };

export function AdminPanel({ initialUsers }: { initialUsers: UserRow[] }) {
  const [users, setUsers] = useState<UserRow[]>(initialUsers);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    setLoading(false);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Falha ao cadastrar."); return; }
    setUsers((u) => [...u, { id: data.id, email: data.email, is_admin: false }]);
    setEmail(""); setPassword("");
  }

  async function removeUser(id: string) {
    setError(null);
    const res = await fetch("/api/admin/users", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Falha ao remover."); return; }
    setUsers((u) => u.filter((x) => x.id !== id));
  }

  return (
    <div className="space-y-6">
      <header>
        <h2 className="font-display text-2xl">Gestão de acessos</h2>
        <p className="text-[var(--text-muted)]">Cadastre e remova quem pode acessar a plataforma.</p>
      </header>

      <Card>
        <form onSubmit={addUser} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="E-mail">
              <input className={inputClass} type="email" value={email}
                onChange={(e) => setEmail(e.target.value)} required />
            </Field>
            <Field label="Senha (mín. 8)">
              <input className={inputClass} type="password" value={password}
                onChange={(e) => setPassword(e.target.value)} required />
            </Field>
          </div>
          {error && <p className="text-sm text-[var(--danger)]">{error}</p>}
          <Button type="submit" disabled={loading}>
            {loading ? "Cadastrando…" : "Cadastrar usuário"}
          </Button>
        </form>
      </Card>

      <Card className="space-y-2">
        <h3 className="font-display text-lg mb-2">Usuários</h3>
        {users.map((u) => (
          <div key={u.id} className="flex items-center justify-between border-b border-[var(--border)] py-2 text-sm">
            <span>{u.email}{u.is_admin && <span className="text-[var(--accent)]"> · admin</span>}</span>
            {!u.is_admin && (
              <button onClick={() => removeUser(u.id)} className="text-[var(--danger)] hover:underline">
                Remover
              </button>
            )}
          </div>
        ))}
        {users.length === 0 && <p className="text-[var(--text-muted)] text-sm">Nenhum usuário ainda.</p>}
      </Card>
    </div>
  );
}
```

- [ ] **Passo 2: Página server (guarda admin + carrega usuários)**

```tsx
// app/admin/page.tsx
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth/guards";
import { AdminPanel } from "./AdminPanel";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("id, is_admin").eq("id", user.id).single()
    : { data: null };

  const check = requireAdmin(
    user ? { id: user.id, email: user.email ?? "" } : null,
    profile ?? null,
  );
  if (!check.ok) redirect(check.redirect);

  const { data: users } = await supabase
    .from("profiles").select("id, email, is_admin").order("created_at");

  return <AdminPanel initialUsers={users ?? []} />;
}
```

- [ ] **Passo 3: Verifique o build**

Execute: `npm run build`
Esperado: rota `/admin` presente.

- [ ] **Passo 4: Commite**

```bash
git add app/admin
git commit -m "feat: página de admin (lista, cadastro e remoção de usuários)"
```

---

### Tarefa 10: Sidebar — email logado, link Admin e logout

**Arquivos:**
- Modificar: `components/Sidebar.tsx`

- [ ] **Passo 1: Ler o Sidebar atual e adicionar a faixa de usuário**

Leia `components/Sidebar.tsx`. Adicione (a) os imports e (b) um rodapé com email + link Admin (se admin) + botão Sair, sem remover a navegação e o saldo existentes. Acrescente este bloco de estado/efeito logo após os hooks atuais:

```tsx
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
// ...dentro do componente, junto aos hooks existentes:
const router = useRouter();
const [email, setEmail] = useState<string | null>(null);
const [isAdmin, setIsAdmin] = useState(false);
useEffect(() => {
  const supabase = createClient();
  supabase.auth.getUser().then(async ({ data: { user } }) => {
    if (!user) return;
    setEmail(user.email ?? null);
    const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
    setIsAdmin(Boolean(data?.is_admin));
  });
}, []);
async function logout() {
  const supabase = createClient();
  await supabase.auth.signOut();
  router.push("/login");
  router.refresh();
}
```

> Garanta que `useState`/`useEffect` estão importados de `react` (o arquivo já usa `useEffect`). Adicione `useState` ao import existente.

- [ ] **Passo 2: Adicionar a UI do rodapé**

Logo antes do fechamento `</aside>`, abaixo do bloco de saldo existente, adicione:

```tsx
<div className="mt-4 space-y-2 border-t border-[var(--border)] pt-3 text-sm">
  {isAdmin && (
    <a href="/admin" className="block text-[var(--text-muted)] hover:text-[var(--text)]">
      Gestão de acessos
    </a>
  )}
  {email && <p className="text-xs text-[var(--text-muted)] truncate">{email}</p>}
  <button onClick={logout} className="text-[var(--danger)] hover:underline">Sair</button>
</div>
```

- [ ] **Passo 3: Verifique o build**

Execute: `npm run build`
Esperado: sem erros.

- [ ] **Passo 4: Commite**

```bash
git add components/Sidebar.tsx
git commit -m "feat: sidebar com email logado, link admin e logout"
```

---

### Tarefa 11: Script de seed do superadmin

**Arquivos:**
- Criar: `scripts/seed-superadmin.ts`
- Modificar: `package.json` (script `seed:admin`)

- [ ] **Passo 1: Escrever o script**

```ts
// scripts/seed-superadmin.ts
// Cria (idempotente) o superadmin a partir de SUPERADMIN_EMAIL/SUPERADMIN_PASSWORD.
// Execução: carregue as envs e rode com tsx/node. Ver package.json.
import { createClient } from "@supabase/supabase-js";

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const email = process.env.SUPERADMIN_EMAIL!;
  const password = process.env.SUPERADMIN_PASSWORD!;
  if (!url || !serviceKey || !email || !password) {
    throw new Error("Defina NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPERADMIN_EMAIL e SUPERADMIN_PASSWORD.");
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Cria o usuário no Auth (ignora se já existir).
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true,
  });

  let userId = data?.user?.id;
  if (error) {
    if (!error.message.toLowerCase().includes("already")) throw error;
    // Já existe: localizar o id via listagem.
    const { data: list } = await admin.auth.admin.listUsers();
    userId = list.users.find((u) => u.email === email)?.id;
  }
  if (!userId) throw new Error("Não foi possível determinar o id do superadmin.");

  // Upsert do profile como admin.
  const { error: pErr } = await admin.from("profiles")
    .upsert({ id: userId, email, is_admin: true });
  if (pErr) throw pErr;

  console.log(`Superadmin pronto: ${email}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
```

- [ ] **Passo 2: Adicionar o script e a dep de execução**

Execute:
```bash
npm install -D tsx dotenv-cli
```
Adicione ao `package.json` em `scripts`:
```json
"seed:admin": "dotenv -e .env.local -- tsx scripts/seed-superadmin.ts"
```

- [ ] **Passo 3: Rodar o seed (após o schema da Tarefa 2 estar aplicado e as envs preenchidas)**

Execute: `npm run seed:admin`
Esperado: imprime "Superadmin pronto: <email>". Rodar de novo não duplica.

- [ ] **Passo 4: Commite**

```bash
git add scripts/seed-superadmin.ts package.json package-lock.json
git commit -m "feat: script idempotente de seed do superadmin"
```

---

### Tarefa 12: Proteger a rota de geração e verificação final

**Arquivos:**
- Modificar: `app/api/generate/route.ts`

- [ ] **Passo 1: Exigir sessão na geração**

Leia `app/api/generate/route.ts`. No início do `POST`, antes de montar o prompt, adicione a verificação de sessão (o matcher do middleware exclui `api/`, então a rota se protege):

```ts
import { createClient } from "@/lib/supabase/server";
// ...no topo do POST:
const supabase = await createClient();
const { data: { user } } = await supabase.auth.getUser();
if (!user) {
  return Response.json({ error: "Não autenticado." }, { status: 401 });
}
```
Mantenha todo o resto do handler como está.

- [ ] **Passo 2: Suíte completa**

Execute: `npm run test`
Esperado: PASSA — incluindo os novos `guards.test.ts` (5) e `validate.test.ts` (3), além dos 13 anteriores = 21 testes.

- [ ] **Passo 3: Build de produção**

Execute: `npm run build`
Esperado: compila; rotas `/login`, `/admin`, `/api/admin/users` presentes; middleware ativo.

- [ ] **Passo 4: Commite**

```bash
git add app/api/generate/route.ts
git commit -m "feat: exigir sessão na rota de geração + verificação final"
```

---

## Notas de configuração (manuais, fora do código)

1. Criar projeto free no Supabase; copiar URL, anon key e service role key para `.env.local` e para as Environment Variables do Vercel.
2. Rodar `supabase/schema.sql` no SQL Editor do Supabase (Tarefa 2).
3. Definir `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` e rodar `npm run seed:admin` (Tarefa 11).
4. No Vercel, após configurar as 5 variáveis, refazer o deploy.
