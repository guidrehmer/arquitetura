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
