CREATE OR REPLACE FUNCTION public.lotto_match_count(a text, b text)
 RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $f$
  select coalesce((select min(i) - 1 from generate_series(1, 7) i
    where i = 7 or (string_to_array(a,'-'))[i] is distinct from (string_to_array(b,'-'))[i]), 0)::int;
$f$;

CREATE OR REPLACE FUNCTION public.lotto_run_draw(winning text, pool numeric, seed text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare d_id uuid; n int; minp numeric; t record; cnt int; per numeric; total int := 0;
begin
  select coalesce(max(draw_number),0)+1 into n from draws;
  select minimum_prize into minp from site_settings where id='singleton';
  insert into draws(draw_number, winning_numbers, prize_pool, random_seed) values (n, winning, pool, seed) returning id into d_id;
  create temp table _w on commit drop as
    select * from (select tk.id ticket_id, tk.wallet_id, lotto_match_count(tk.number, winning) mc
      from tickets tk join wallets w on w.id = tk.wallet_id
      where tk.is_active and not w.is_banned) s where mc >= 2;
  -- per-ticket fraction; shared=true means the slice is split among holders (jackpots)
  for t in select * from (values (2, 27171::numeric, false), (3, 5450, false), (4, 274, false), (5, 13.65, true), (6, 1.08355343, true)) v(mc, div, shared) loop
    select count(*) into cnt from _w where mc = t.mc;
    if cnt > 0 then
      per := pool / t.div;
      if t.shared then per := per / cnt; end if;
      if minp > 0 and per < minp then per := minp; end if;
      insert into prizes(draw_id, wallet_id, ticket_id, match_count, amount, expires_at)
        select d_id, wallet_id, ticket_id, mc, per, now() + interval '90 days' from _w where mc = t.mc;
      total := total + cnt;
    end if;
  end loop;
  return jsonb_build_object('drawNumber', n, 'drawId', d_id, 'winners', total);
end $function$;