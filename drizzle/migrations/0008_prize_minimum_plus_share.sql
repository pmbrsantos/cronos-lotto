CREATE OR REPLACE FUNCTION public.lotto_run_draw(winning text, pool numeric, seed text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare d_id uuid; n int; minp numeric; t record; cnt int; per numeric; total int := 0;
begin
  select coalesce(max(draw_number),0)+1 into n from draws;
  select coalesce(minimum_prize,0) into minp from site_settings where id='singleton';
  insert into draws(draw_number, winning_numbers, prize_pool, random_seed) values (n, winning, pool, seed) returning id into d_id;
  create temp table _w on commit drop as
    select * from (select tk.id ticket_id, tk.wallet_id, lotto_match_count(tk.number, winning) mc
      from tickets tk join wallets w on w.id = tk.wallet_id
      where tk.is_active and not w.is_banned) s where mc >= 2;
  for t in select * from (values (2, 0::numeric, false), (3, 5450::numeric, false), (4, 274, false), (5, 13.65, true), (6, 1.08355343, true)) v(mc, div, shared) loop
    select count(*) into cnt from _w where mc = t.mc;
    if cnt > 0 then
      if t.div = 0 then per := minp;
      else
        per := pool / t.div;
        if t.shared then per := per / cnt; end if;
        per := minp + per;
      end if;
      insert into prizes(draw_id, wallet_id, ticket_id, match_count, amount, expires_at)
        select d_id, wallet_id, ticket_id, mc, per, now() + interval '30 days' from _w where mc = t.mc;
      total := total + cnt;
    end if;
  end loop;
  return jsonb_build_object('drawNumber', n, 'drawId', d_id, 'winners', total);
end $function$;