create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('SUPER_ADMIN','ADMIN');
create type public.prize_status as enum ('PENDING','CLAIMED','EXPIRED','CANCELLED');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null default 'ADMIN',
  name text,
  wallet_address text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id)
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  address text not null unique,
  stake_amount numeric(36,18) not null default 0,
  is_banned boolean not null default false,
  ban_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_sync_at timestamptz
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  number varchar(17) not null,
  is_active boolean not null default true,
  is_custom boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tickets(wallet_id);
create index on public.tickets(is_active);

create table public.draws (
  id uuid primary key default gen_random_uuid(),
  draw_number int not null unique,
  winning_numbers varchar(17) not null,
  prize_pool numeric(36,18) not null,
  random_seed text,
  executed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.prizes (
  id uuid primary key default gen_random_uuid(),
  draw_id uuid not null references public.draws(id),
  wallet_id uuid not null references public.wallets(id),
  ticket_id uuid not null references public.tickets(id),
  match_count int not null,
  amount numeric(36,18) not null,
  status public.prize_status not null default 'PENDING',
  claimed_at timestamptz,
  transaction_hash text,
  paid_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.prizes(draw_id);
create index on public.prizes(wallet_id);
create index on public.prizes(status);

create table public.site_settings (
  id text primary key default 'singleton',
  ticket_cost numeric(36,18) not null default 200,
  minimum_prize numeric(36,18) not null default 5,
  jackpot_wallet_address text,
  hot_wallet_address text,
  validator_address text,
  validator_moniker text,
  chain_rest_url text default 'https://rest.mainnet.crypto.org',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values ('singleton');

create table public.sync_jobs (
  id uuid primary key default gen_random_uuid(),
  type text not null,
  status text not null default 'RUNNING',
  progress int not null default 0,
  total int not null default 0,
  error text,
  metadata jsonb,
  started_at timestamptz default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create schema if not exists private;
create table private.job_token (id int primary key default 1, token text not null);
insert into private.job_token (token) values (encode(extensions.gen_random_bytes(32),'hex'));
revoke all on schema private from anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['user_roles','wallets','tickets','draws','prizes','site_settings','sync_jobs'] loop
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create or replace function public.lotto_match_count(a text, b text) returns int
language sql immutable set search_path = public as $$
  select count(*)::int from (
    select distinct x from unnest(string_to_array(a,'-')) x
    intersect select distinct y from unnest(string_to_array(b,'-')) y) s;
$$;

create or replace function public.lotto_random_ticket() returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(lpad((get_byte(extensions.gen_random_bytes(1),0) % 16)::text,2,'0'), '-')
  from generate_series(1,6);
$$;

create or replace function public.lotto_apply_stakes(snapshot jsonb, full_snapshot boolean default true)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare cost numeric; w record; want int; have int; changed int := 0;
begin
  select ticket_cost into cost from site_settings where id='singleton';
  insert into wallets(address) select distinct s->>'address' from jsonb_array_elements(snapshot) s
    on conflict (address) do nothing;
  update wallets set stake_amount = coalesce((select sum((s->>'amount')::numeric) from jsonb_array_elements(snapshot) s where s->>'address' = wallets.address), 0),
    last_sync_at = now(), updated_at = now()
  where full_snapshot or address in (select s->>'address' from jsonb_array_elements(snapshot) s);
  for w in select id, stake_amount, is_banned from wallets
           where full_snapshot or address in (select s->>'address' from jsonb_array_elements(snapshot) s) loop
    want := case when w.is_banned or cost <= 0 then 0 else floor(w.stake_amount / cost)::int end;
    select count(*) into have from tickets where wallet_id = w.id and is_active;
    if want > have then
      insert into tickets(wallet_id, number) select w.id, lotto_random_ticket() from generate_series(1, want - have);
      changed := changed + 1;
    elsif want < have then
      update tickets set is_active = false, updated_at = now() where id in (
        select id from tickets where wallet_id = w.id and is_active order by is_custom, created_at desc limit have - want);
      changed := changed + 1;
    end if;
  end loop;
  return jsonb_build_object('wallets', jsonb_array_length(snapshot), 'changed', changed);
end $$;

create or replace function public.lotto_run_draw(winning text, pool numeric, seed text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare d_id uuid; n int; minp numeric; tiers jsonb := '{"6":92.29,"5":7.33,"4":0.33,"3":0.05}'; t record; cnt int; per numeric; total int := 0;
begin
  select coalesce(max(draw_number),0)+1 into n from draws;
  select minimum_prize into minp from site_settings where id='singleton';
  insert into draws(draw_number, winning_numbers, prize_pool, random_seed) values (n, winning, pool, seed) returning id into d_id;
  create temp table _w on commit drop as
    select tk.id ticket_id, tk.wallet_id, lotto_match_count(tk.number, winning) mc
    from tickets tk join wallets w on w.id = tk.wallet_id
    where tk.is_active and not w.is_banned and lotto_match_count(tk.number, winning) >= 3;
  for t in select key::int mc, value::numeric pct from jsonb_each_text(tiers) loop
    select count(*) into cnt from _w where mc = t.mc;
    if cnt > 0 then
      per := pool * t.pct / 100 / cnt;
      if minp > 0 and per < minp then per := minp; end if;
      insert into prizes(draw_id, wallet_id, ticket_id, match_count, amount, expires_at)
        select d_id, wallet_id, ticket_id, mc, per, now() + interval '90 days' from _w where mc = t.mc;
      total := total + cnt;
    end if;
  end loop;
  return jsonb_build_object('drawNumber', n, 'drawId', d_id, 'winners', total);
end $$;

create or replace function public.lotto_job_token() returns text
language sql stable security definer set search_path = private, public as $$ select token from private.job_token where id = 1 $$;

revoke all on function public.lotto_apply_stakes(jsonb, boolean) from public, anon, authenticated;
revoke all on function public.lotto_run_draw(text, numeric, text) from public, anon, authenticated;
revoke all on function public.lotto_job_token() from public, anon, authenticated;
revoke all on function public.lotto_random_ticket() from public, anon, authenticated;
grant execute on function public.lotto_apply_stakes(jsonb, boolean) to service_role;
grant execute on function public.lotto_run_draw(text, numeric, text) to service_role;
grant execute on function public.lotto_job_token() to service_role;
grant execute on function public.lotto_random_ticket() to service_role;