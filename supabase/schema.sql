-- supabase/schema.sql
-- Perfis de usuário. id referencia auth.users.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Função auxiliar para checar admin SEM recursão de RLS.
-- security definer executa com os privilégios do dono (ignora RLS na leitura),
-- evitando o erro 42P17 (infinite recursion) que ocorreria se a policy de
-- profiles fizesse subquery na própria profiles.
create or replace function public.is_admin(uid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = uid), false);
$$;

-- Cada usuário lê o próprio perfil; admin lê todos (via função, sem recursão).
create policy "leitura do próprio perfil ou admin"
  on public.profiles for select
  using (
    auth.uid() = id
    or public.is_admin(auth.uid())
  );

-- Escrita (insert/update/delete) só pela service role (admin no servidor),
-- que ignora RLS. Nenhuma policy de escrita para usuários comuns.
