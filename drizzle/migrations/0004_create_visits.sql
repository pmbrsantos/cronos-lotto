CREATE TABLE public.visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id text NOT NULL,
  address text,
  ip text,
  country text,
  platform text NOT NULL DEFAULT 'Browser',
  browser text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.visits TO service_role;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
CREATE INDEX visits_created_at_idx ON public.visits (created_at);
CREATE INDEX visits_address_idx ON public.visits (address, created_at DESC);