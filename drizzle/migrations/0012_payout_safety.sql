CREATE TABLE public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  actor_email text,
  action text NOT NULL,
  details jsonb
);
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_audit_log FROM anon, authenticated;
GRANT ALL ON public.admin_audit_log TO service_role;
ALTER TABLE public.site_settings ADD COLUMN payout_max_per_run numeric NOT NULL DEFAULT 300;
ALTER TABLE public.site_settings ADD COLUMN payout_max_per_day numeric NOT NULL DEFAULT 1000;
ALTER TABLE public.site_settings ADD COLUMN payment_wallet_changed_at timestamptz;