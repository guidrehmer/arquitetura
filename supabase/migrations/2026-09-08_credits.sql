-- supabase/migrations/2026-09-08_credits.sql
-- Créditos no servidor: saldo em profiles, histórico em generations e RPCs atômicas
-- (débito com rate limit e estorno). Idempotente.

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
drop policy if exists "usuário lê as próprias gerações" on public.generations;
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
  if p_cost < 0 then raise exception 'invalid_cost'; end if;
  update public.profiles set credits = credits + p_cost where id = v_uid returning credits into v_balance;
  return v_balance;
end $$;

revoke all on function public.consume_credits(text, integer, integer) from public;
revoke all on function public.refund_credits(integer) from public;
grant execute on function public.consume_credits(text, integer, integer) to authenticated;
grant execute on function public.refund_credits(integer) to authenticated;
