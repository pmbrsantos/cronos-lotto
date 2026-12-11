# Security audit: corrective actions

## What I checked

I compared each audit finding with the current code and the live backend. Findings 1, 2, 4 and 5 are confirmed in the code. One thing the audit could not see is confirmed in the live backend and is the most urgent:

- Email-and-password sign-up is open. Eight unknown accounts were created on 9 December 2026 (four unconfirmed Gmail addresses, three confirmed throwaway addresses, one Mailinator address). None has admin access, and there is still exactly one admin (you, SUPER_ADMIN).
- Your own admin account also carries an email-and-password login next to Google.
- Current settings are untouched: 200 CRO per ticket, 5 CRO minimum prize, 300 CRO per run, 1,000 CRO per day, official chain address.

## What will change

### 1. Close the open sign-up (new, urgent)
- Switch off email-and-password sign-in and sign-up, leaving Google as the only way in.
- Delete the eight unknown accounts.
- Admin access additionally requires that the account signed in with Google, so a password account can never act as an admin.

### 2. Payment wallet protection (audit finding 1)
- Only a SUPER_ADMIN can: save Settings, run a payout, remove the payment wallet, run a draw or stake sync by hand, ban a wallet, cancel expired prizes. Ordinary admins keep read access. You are the only admin today, so nothing changes for you.
- Settings are validated before saving:
  - ticket cost: a whole number from 1 to 1,000,000 CRO
  - minimum prize: above 0, up to 1,000 CRO
  - payout limits: above 0, up to a fixed ceiling
  - wallet addresses: valid CRO addresses (validator: a valid validator address)
  - chain address: only the official `rest.mainnet.crypto.org`
- A fixed ceiling in the code that Admin cannot raise: 2,000 CRO per run and 5,000 CRO per day. Your current 300 / 1,000 stay as they are. A jackpot-size prize would need this ceiling raised by a code change first, on purpose. Tell me if you prefer other numbers.
- The payment bot signs only for the Crypto.org mainnet and stops if the chain it reaches reports anything else.
- Settings changes, bans, manual draws and admin additions/removals are all written to the audit log (some already are).

### 3. Admin pre-registration (audit finding 2)
- Adding an admin by email is refused when an account with that email already exists and is not a confirmed Google-only account. The message says to remove that account first.
- The first-admin claim reads the owner email from protected storage instead of the code, and requires a Google sign-in.

### 4. Wallet sign-in key separated from the scheduler key (audit finding 4)
- Wallet sign-in tokens get their own new secret. Effect: every visitor signs in with their wallet once more; prizes and tickets are unaffected.
- Token and key comparisons use constant-time checks.
- First confirm that all three scheduled jobs (sync, draw, payout) use the managed scheduler credential; then remove the old job-token fallback from the jobs address so that token can no longer run draws or payouts.

### 5. Bad input and error messages (audit finding 5 and notes)
- Page size and offset on the public draws list and the admin wallet and ticket lists are clamped to safe whole numbers, using the existing helpers.
- Unexpected server errors return a plain "Server error" to visitors; the detail goes to the server log only.
- The sign-in message shows only one of your own site addresses (cronoslotto.com, www, the lovable.app address, preview); anything else falls back to cronoslotto.com.
- Visitor IP is taken only from the trusted network header, not from one a visitor can fake.

### 6. Checks after the changes
- New tests, one per rule: SUPER_ADMIN-only actions, each settings limit, the ceiling, the chain pin, refused pre-existing accounts, clamped page sizes, generic error text.
- Run the full test suite and the quick security scan.
- Confirm `/.env` and `/.git/config` return "not found" on the published site.
- Sign in to Admin with Google in the preview and confirm Settings, Payouts and Jobs still work.

## Not doing, and why

- Request rate limits (audit finding 3): the backend has no standard rate-limiting feature yet, so this is a known gap I am leaving out. Tell me if you want a home-made per-wallet limit on sign-in codes despite that trade-off.
- The `.env` file in the repository: it holds only public identifiers and is managed by the platform; no private key is in it.
- Empty migration files: migration history is managed by the platform and is not something I can rewrite; the live database is the source of truth and its table protections are checked by the security scan.
- Audit items 2, 3, 6, 7, 10, 11, 12, 14 found no problem.

## Optional ideas

- A content security policy header as extra protection against script injection.
- Moving admin actions to their own address, separate from the public one.

## Technical details

- `src/lib/lotto.server.ts`: `superOnly()` guard on `PUT /api/admin/site-settings`, `payouts/run`, `payouts/clear-wallet`, `jobs/:name`, `wallets/:id/ban`, `prizes/cancel-expired`; settings validation moved to a pure module (`src/lib/settings-rules.ts`) with tests; `adminUser` requires a `google` identity; pre-hijack check in `POST /api/admin/users`; `walletKey()` reads `WALLET_SESSION_SECRET`; constant-time MAC compare; limit/offset via `walletRange`/`pageRange`; host allow-list; drop `x-forwarded-for`; owner email from `ADMIN_OWNER_EMAIL`.
- `src/lib/payout.server.ts`: chain id constant `crypto-org-chain-mainnet-1`, abort on mismatch; `overLimit` inputs capped by hard-coded ceilings in `payout-plan.ts`.
- `src/routes/api/public/lotto/$.ts`: generic 500 body.
- `src/routes/api/public/jobs/$job.ts`: remove `lotto_job_token` fallback after `list_http_schedules` confirms managed auth.
- Backend: disable the email provider; delete the eight non-admin `auth.users` through the admin API; add secrets `WALLET_SESSION_SECRET` (generated) and `ADMIN_OWNER_EMAIL`.
- AGENTS.md: record SUPER_ADMIN-only money actions, code-level payout ceilings, pinned chain, separate wallet-session secret.
