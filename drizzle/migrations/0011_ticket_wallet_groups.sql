CREATE OR REPLACE FUNCTION public.lotto_ticket_wallets(_search text, _limit int, _offset int)
RETURNS TABLE(address text, stake_amount numeric, ticket_count bigint, newest timestamptz, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH g AS (
    SELECT w.address, w.stake_amount::numeric AS stake_amount, count(*) AS ticket_count, max(t.created_at) AS newest
    FROM public.tickets t JOIN public.wallets w ON w.id = t.wallet_id
    WHERE t.is_active AND (coalesce(_search,'') = '' OR w.address ILIKE '%' || _search || '%')
    GROUP BY w.address, w.stake_amount
  )
  SELECT g.*, count(*) OVER () AS total FROM g
  ORDER BY g.ticket_count DESC, g.address
  LIMIT _limit OFFSET _offset
$$;
REVOKE ALL ON FUNCTION public.lotto_ticket_wallets(text,int,int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lotto_ticket_wallets(text,int,int) TO service_role;