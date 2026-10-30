# One payment per wallet

## What changes
Each payment run sends a separate transaction to each wallet, containing one transfer of that wallet's total claimed prizes. All wallets then display the full amount correctly.

Example: wallet A claimed 8 Bronze prizes, so it gets a single 40 CRO payment. Wallet B gets its own separate transaction.

- The memo stays "CRO Lotto - prize payment".
- Each prize in My Prizes and Admin links to the transaction that paid its wallet.
- Admin Payouts shows each run with one row per wallet: wallet address, number of prizes, total, transaction link, and status.
- If one wallet's payment fails, the others are still paid. The failed wallet's prizes stay claimed for the next run, and the run shows as "Partial".
- The safety limits stay the same: 300 CRO per run, 1,000 CRO per day, and the balance-drop alarm. All fees in a run count toward the balance check.
- Fees go up slightly, about 0.00003 CRO for each extra wallet.

## Technical details
- `payout-plan.ts`: add `groupByAddress(batch)`, which returns `{address, total, prizeIds}[]`. Calculate fees for each transaction (one message each) and sum them for the balance check. Update the tests.
- `payout.server.ts`: read the account sequence once. Then, for each group in order, sign a body with a single `MsgSend` at sequence+n and broadcast it with SYNC. If it is accepted, set `paid_at` and `transaction_hash` on that group's prizes only. If it is rejected, unlock that group's prizes and stop at this group, because later sequence numbers would fail. Confirm each hash afterwards. If a group fails on chain, reset its prizes.
- Migration: add nullable `tx_hash` and `status` columns to `payout_run_items`, so each wallet's transaction is recorded. Keep `payout_runs.tx_hash` for the first hash, and add a `PARTIAL` status value.
- Admin Payouts details: group items by address, with a Mintscan link for each.
