ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS payment_bot_mnemonic_enc text, ADD COLUMN IF NOT EXISTS payout_bot_enabled boolean NOT NULL DEFAULT false;

CREATE TABLE public.payout_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  trigger text NOT NULL DEFAULT 'schedule',
  status text NOT NULL DEFAULT 'RUNNING',
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  signer_address text,
  prize_count integer NOT NULL DEFAULT 0,
  total_amount numeric NOT NULL DEFAULT 0,
  fee_basecro bigint,
  balance_before numeric,
  tx_hash text,
  error text
);
GRANT ALL ON public.payout_runs TO service_role;
ALTER TABLE public.payout_runs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payout_run_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.payout_runs(id) ON DELETE CASCADE,
  prize_id uuid NOT NULL,
  address text NOT NULL,
  amount numeric NOT NULL,
  draw_number integer,
  match_count integer
);
CREATE INDEX payout_run_items_run_idx ON public.payout_run_items(run_id);
GRANT ALL ON public.payout_run_items TO service_role;
ALTER TABLE public.payout_run_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.prizes ADD COLUMN IF NOT EXISTS payout_run_id uuid;

CREATE OR REPLACE FUNCTION public.lotto_lock_payout(_run uuid, _max integer)
RETURNS TABLE(prize_id uuid, address text, amount numeric, draw_number integer, match_count integer)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  WITH picked AS (
    SELECT p.id FROM prizes p
    WHERE p.status = 'CLAIMED' AND p.paid_at IS NULL AND p.payout_run_id IS NULL
    ORDER BY p.claimed_at NULLS LAST, p.id
    LIMIT _max FOR UPDATE SKIP LOCKED
  ), upd AS (
    UPDATE prizes p SET payout_run_id = _run FROM picked WHERE p.id = picked.id RETURNING p.id, p.wallet_id, p.amount, p.draw_id, p.match_count
  )
  SELECT upd.id, w.address, upd.amount, d.draw_number, upd.match_count
  FROM upd JOIN wallets w ON w.id = upd.wallet_id LEFT JOIN draws d ON d.id = upd.draw_id;
$$;
REVOKE ALL ON FUNCTION public.lotto_lock_payout(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.lotto_lock_payout(uuid, integer) TO service_role;