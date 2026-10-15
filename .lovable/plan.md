# Import the old CRO Lotto history

## What gets imported
- **469 wallets**, with their current stake and ban status, so stakers take part without signing in again.
- **53,381 tickets**, keeping the exact numbers. 24,401 stay active and 28,980 are kept as history.
- **222 past draws**, keeping their original draw numbers and winning numbers. The last one is #2487 (8 Oct 2026), so tonight's draw becomes the next number.
- **19,954 prizes**: 6,595 paid, 319 still pending and 13,040 cancelled. Paid prizes keep their claim and payment dates.

## Replacing today's test data
- The 4 wallets and 609 tickets created by the test stake sync are replaced by the imported ones. Those 4 addresses are also in the old data.

## Conversions
- Stakes and prize amounts in the old data are in the smallest CRO unit. They're divided by 100,000,000 to give CRO.
- Old statuses map like this: paid becomes Claimed + paid, pending becomes Pending, cancelled becomes Cancelled.
- Old draws didn't record their prize pool, so it shows as 0 for past draws. Prizes keep their real amounts.
- Pending prizes keep the old 90-day claim deadline, counted from their draw.

## Checks afterwards
- Counts match the files.
- Spot-check one wallet's tickets, the latest draw and a few prizes against the live site.
- Run one stake sync to make sure the imported wallets update correctly. The sync doesn't create a draw.

## Technical details
- Use psql COPY from /mnt/user-uploads into staging temp tables, then INSERT into the real tables. New UUIDs come from mapping old integer ids (wallet_id, ticket_id, draw_id) through temp tables.
- draws.draw_number = old draw_id; random_seed = null; prize_pool = 0.
- prizes.match_count = the length of winning_sequence. status: paid → CLAIMED with paid_at = completed_at and transaction_hash = complete_transaction_hash; claimed_at is kept. expires_at = drawn_at + 90 days.
- Ticket numbers are converted to the format the app stores. The existing app format is checked first.
- Wallet stake_amount comes from wallets.csv in basecro, divided by 1e8. wallet_stakes.csv (validator 4) is used as a cross-check.
- Inserts go through the database query tools, not migrations.
- Before the test wallets and tickets are deleted, the import is checked on a copy of the data first.
