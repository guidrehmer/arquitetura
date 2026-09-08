-- supabase/schema.sql
-- Estado completo do schema para bancos novos. Em bancos existentes, aplicar `migrations/*.sql` em ordem.

-- Perfis de usuário. id referencia auth.users.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  is_admin boolean not null default false,
  credits integer not null default 100 check (credits >= 0),
  created_at timestamptz not null default now()
);
create index if not exists profiles_created_at_idx on public.profiles (created_at);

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
drop policy if exists "leitura do próprio perfil ou admin" on public.profiles;
create policy "leitura do próprio perfil ou admin"
  on public.profiles for select
  using (
    auth.uid() = id
    or public.is_admin(auth.uid())
  );

-- Escrita (insert/update/delete) só pela service role (admin no servidor),
-- que ignora RLS. Nenhuma policy de escrita para usuários comuns.
-- O saldo (credits) só muda via RPCs abaixo (security definer).

-- Histórico de gerações (base do rate limit por minuto).
create table if not exists public.generations (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  module text not null,
  cost integer not null,
  created_at timestamptz not null default now()
);
create index if not exists generations_user_created_idx on public.generations (user_id, created_at desc);
alter table public.generations enable row level security;
drop policy if exists "usuário lê as próprias gerações" on public.generations;
create policy "usuário lê as próprias gerações" on public.generations for select using (auth.uid() = user_id);

-- Débito atômico com rate limit: lança unauthenticated | invalid_cost | rate_limited | insufficient_credits.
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

-- Estorno (best-effort, chamado pelo servidor quando o provedor falha após o débito).
create or replace function public.refund_credits(p_cost integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_balance integer;
begin
  if v_uid is null then raise exception 'unauthenticated'; end if;
  if p_cost < 0 then raise exception 'invalid_cost'; end if;
  update public.profiles set credits = credits + p_cost where id = v_uid returning credits into v_balance;
  return v_balance;
end $$;

revoke all on function public.consume_credits(text, integer, integer) from public;
revoke all on function public.refund_credits(integer) from public;
grant execute on function public.consume_credits(text, integer, integer) to authenticated;
grant execute on function public.refund_credits(integer) to authenticated;
