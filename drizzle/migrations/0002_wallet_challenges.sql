CREATE TABLE public.wallet_challenges (
  nonce text PRIMARY KEY,
  address text NOT NULL,
  purpose text NOT NULL CHECK (purpose IN ('login','claim')),
  message text NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.wallet_challenges TO service_role;
ALTER TABLE public.wallet_challenges ENABLE ROW LEVEL SECURITY;
CREATE INDEX wallet_challenges_expires_idx ON public.wallet_challenges (expires_at);