# Safe restart of prize payments with a new wallet

## Short answer
- **Is the site the likely source?** Unconfirmed, and nothing so far points to it. The stolen transfer had no memo. This site's bot always writes "CRO Lotto - prize payment" and records every send in its run log, and no run matches that transfer. The site stores the phrase only in encrypted form, the key sits in protected secret storage, nobody can read the phrase back (not even admins), and the quick security checks found nothing. The newer deep review hasn't posted results yet.
- **More likely places the phrase leaked from:** the old payout server (it held the phrase in its keyring, and that keyring password was pasted into this chat earlier), any computer or phone where the phrase was typed or saved, password managers or notes, and screenshots.
- **Is it safe to fund a new wallet?** Yes, as long as the new wallet is brand new, and it should only ever hold a small float.

## Steps
1. **Check first (read-only):** confirm automatic payouts are still off. Read the latest deep security review. Check the admin sign-in history and settings changes around 29 Oct, to see whether anyone else signed in or the phrase was changed.
2. **You, off the site:** create a new wallet on a clean device. Never type its phrase anywhere except the Admin field. Shut down the old payout server or wipe its keyring. Move whatever is left in the old wallet, and end its staking and locks as soon as they allow it.
3. **Separate the two jobs:** the jackpot (staked and locked CRO) stays in a wallet that is only kept offline, ideally on a Ledger, and is never given to the bot. The bot wallet only holds enough CRO for about one week of claimed prizes.
4. **Extra safety in the app (build work):**
   - A "Replace payment wallet" action that clears the old encrypted phrase for good and logs who changed it and when.
   - A maximum CRO amount per run and per day. If a payout would go over it, the bot stops.
   - A warning on the Admin Payouts page if the bot wallet's balance drops without a matching run. That would have caught this transfer.
   - An audit log of admin sign-ins and settings changes, shown in Admin.
5. **Turn payouts back on:** paste the new phrase, check the address shown, run one manual payout, then switch automatic payouts back on.

## Technical details
- Add `admin_audit_log` (service-role only) written by the settings PUT and admin sign-in. Add `payout_limits` (max_per_run, max_per_day) to site_settings, enforced in `runPayout` before broadcast.
- Balance watch: each payout run and the daily sync compare the on-chain balance with the last known balance minus logged payouts, and flag any gap.
- Rotate the `PAYMENT_BOT_KEY` secret together with the new phrase, so old encrypted copies become useless.
