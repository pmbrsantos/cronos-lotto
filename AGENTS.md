<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Admin participant status is derived from current stake and ban state through `participant-status.ts`, not persisted separately, so stake refreshes cannot leave stale activity labels.
- Admin draw history uses counted server-side pagination with the page in URL search parameters, so all historical draws remain reachable as history grows.
- Admin payouts use counted pagination with page and limit in URL search parameters; All reads in bounded chunks, and shared AdminTable expansion renders details directly after their run.
- Every Admin list page offers the same page-size control (50 / 100 / All through `payout-pagination`) plus `AdminPager`, so lists page identically; chunked All reads must sort by a unique tiebreaker (`id`) after the primary key, because equal timestamps otherwise make chunks skip rows.
- Draw prize pools and displayed jackpot holdings both include owned tier-locked principal; payout liquidity checks remain separate so awards use total holdings without broadcasting unfunded payments.
- The lotto backend runs in this app: logic in `src/lib/lotto.server.ts`, data in Lovable Cloud tables accessed only server-side (RLS on, no client policies). Pages read via the `lottoGet` server fn; wallet sign-in and admin hit `/api/public/lotto/*`, each action verifying its caller (ADR-36 signature or admin session + user_roles) — no external payout API exists; payouts run only through the in-app bot.
- Heavy per-row lotto work (stake→ticket allocation, draw matching/prize split) lives in SQL functions `lotto_apply_stakes` / `lotto_run_draw`; winning numbers come from crypto.getRandomValues in the Worker — avoids Worker subrequest/CPU limits.
- Scheduled jobs are managed HTTP schedules calling `/api/public/jobs/$job` (authenticateCronRequest only; no other token can run jobs) — the old server must stay off so only one system runs draws.
- Wallets connect without cosmos-kit, mirroring the staking dashboard project: extensions via injected `window.keplr`/`window.leap` signArbitrary, phones via WalletConnect sign-client with an ADR-36 doc over `cosmos_signAmino` and direct app deep links — cosmos-kit's adapters stalled on the Crypto.com extension and phone apps.
- Desktop sign-in/claim use server-issued one-time challenges; Keplr signs them with signArbitrary, the Crypto.com Onchain extension signs an amino self-send proof (memo = challenge, account/sequence 0, never broadcast) — that extension can't confirm plain-message signing on Ledger, and amino is the only format Ledger accepts.
- WalletConnect needs Node built-in shims (buffer, events) via the resolveId plugin in vite.config.ts, plus `src/lib/wallets/polyfill.ts` loaded before sign-client and listed in package.json `sideEffects` — the production build otherwise stubs them out.
- WalletConnect metadata uses a dedicated app-brand asset, not a wallet-provider logo, so connection and signing prompts identify this app.
- Ult App WalletConnect sign-in and claims use the shared amino self-send proof and pass the signed document to the existing strict verifier; Keplr Mobile retains ADR-36 — preserves Ledger compatibility without weakening challenge verification or broadcasting transactions.

- Admin access uses Google sign-in only; admins are pre-registered by email (auth user without password) plus a user_roles row, and the first signed-in Google account can claim SUPER_ADMIN when no admins exist — avoids password management.
- App-managed connection settings use write-only masked Admin fields; the public wallet provider ID is fetched from a narrow configuration endpoint before client initialization — allows configuration without leaking private credentials. Platform-managed backend and scheduler credentials stay in managed secret storage.
- Admin leaf routes share a metadata helper while retaining their own head definitions — keeps private pages uniquely titled and excluded from indexing.
- The prize payment bot runs in-app (`src/lib/payout.server.ts`, job `payout` every 4h, pure rules in `payout-plan.ts`): mnemonic is AES-GCM encrypted with the `PAYMENT_BOT_KEY` secret in site_settings, prizes are locked per run via `lotto_lock_payout` and marked paid on broadcast acceptance — prevents double payment.
- The payment bot signs only with the encrypted phrase saved in Admin (no environment fallback), stops on per-run/per-day CRO limits or an unexplained wallet balance drop, and saving a new phrase switches automatic payouts off; admin actions go to `admin_audit_log` — limits damage from a leaked bot wallet and leaves a trail.
- Recurring UI blocks render through one shared component (`PayoutWalletCard` in `src/components/admin.tsx`, `PrizeTierBar` in `src/components/lotto.tsx`), reused by every page that shows them — keeps identical data and visuals wherever they appear.
- Balance-drop checks subtract only chain-verified fees of exclusively Authz Exec transactions by the payout wallet since the previous run; incomplete history retains the alert, and ordinary sends remain checked — allows restaking without masking transfers.
- Wallet ban checks run only after ownership proof or active admin authorization inside supported actions; challenges never check bans, and unverified visits store no wallet address — prevents anonymous ban-state probing while retaining bans.
- Money/rule/access actions (save Settings, payout, wallet removal, manual jobs, ban, cancel expired) are SUPER_ADMIN-only and audited; admins need a Google identity — a lesser or password account can't reach the payout wallet.
- `settings-rules.ts` validates Settings; payout ceilings and the pinned chain live in `payout-plan.ts`, node host is allow-listed — the database alone can't raise limits or redirect the bot.
- Wallet tokens use their own `WALLET_SESSION_SECRET` — no other credential mints wallet sessions.
- Email sign-in is off; only confirmed Google-only accounts can be pre-registered as admin — prevents email pre-hijack.
- Public endpoints return generic errors; list ranges go through `pageRange`/`walletRange` — no leaked internals or bad ranges.
