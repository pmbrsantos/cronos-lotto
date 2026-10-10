create or replace function public.lotto_apply_stakes(snapshot jsonb, full_snapshot boolean default true)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare cost numeric; w record; want int; have int; changed int := 0;
begin
  select ticket_cost into cost from site_settings where id='singleton';
  -- Only a single-wallet refresh (wallet sign-in) registers a new participant; the full sync updates registered wallets.
  if not full_snapshot then
    insert into wallets(address) select distinct s->>'address' from jsonb_array_elements(snapshot) s
      on conflict (address) do nothing;
  end if;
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
  return jsonb_build_object('delegators', jsonb_array_length(snapshot), 'walletsChanged', changed);
end $$;