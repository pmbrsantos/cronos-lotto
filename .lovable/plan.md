# Run the prize payment bot inside CRO Lotto

## What changes
- Every 4 hours the site pays every **Claimed** prize from the payout wallet, then marks those prizes **Paid** with the transaction code. You no longer need the separate payout server.
- Each payment uses the memo **"CRO Lotto - prize payment"**.
- Admin → Settings gets a **Payment Bot** section:
  - **Payment Bot Mnemonic** field. It is masked as `*********`, write-only, and can never be read back.
  - An on/off switch for automatic payouts. It starts **off**, so you can test before going live.
  - The payout wallet address (shown once the mnemonic is saved) and its current CRO balance.
- New Admin → **Payouts** page:
  - A list of every run: time, status (paid / nothing to pay / failed), number of prizes, total CRO, fee, transaction link (Mintscan crypto-org) and any error.
  - A details view for each run: every address paid, the draw and prize, and the amount.
  - A **Run payout now** button.

## Safety rules
- Before sending, the bot checks the wallet balance. If it can't cover all prizes plus the fee, it pays nothing and logs "insufficient balance".
- Prizes are locked for a run before sending, so two runs can never pay the same prize twice. If the send fails, they go back to Claimed.
- Each run pays at most 50 prizes in one transaction. Anything left over is paid in the next run.
- The mnemonic is stored encrypted with a separate key that only the server holds. It never reaches the browser and never appears in logs.

## Your part when it's live
1. Paste the mnemonic into Admin → Settings and check that the shown address is your payout wallet.
2. Press **Run payout now** once and check the log.
3. Turn on automatic payouts, then remove the cron line on the old payout server so nothing is paid twice.
4. The mnemonic was never shared in chat, so keep it that way: enter it only in the Admin field.

## Technical details
- Secret: `PAYMENT_BOT_KEY` (generated) encrypts the mnemonic with AES-GCM; the ciphertext is stored in `site_settings.payment_bot_mnemonic_enc`. Optional env `PAYMENT_BOT_MNEMONIC` is a fallback when no Admin value is set. Masked through the existing connection-settings helpers (add a field plus tests).
- Signing in the Worker: @scure/bip39 + @scure/bip32 (path m/44'/394'/0'/0/0), existing @noble secp256k1, and hand-rolled protobuf in src/lib/proto.ts (MsgSend per prize in one SIGN_MODE_DIRECT tx). Account number and sequence come from REST; broadcast via `/cosmos/tx/v1beta1/txs` (BROADCAST_MODE_SYNC), then poll for inclusion.
- Migration: `payout_runs` table (status, started/finished, count, total, fee, tx_hash, error, signer address) and `payout_run_items` (run, prize, address, amount); prizes gain `payout_run_id` for the lock. RLS on, service_role only, read via the admin API.
- New job `payout` on `/api/public/jobs/$job`; managed HTTP schedule `0 */4 * * *`; the handler exits early when the switch is off.
- The existing basic-auth payout endpoints stay working during the switchover.
- Tests: memo text, insufficient-balance skip, no double-pay lock, 50-prize cap, mnemonic mask/preserve.
