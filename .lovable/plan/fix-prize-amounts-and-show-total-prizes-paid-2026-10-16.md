# Fix prize amounts and show Total Prizes Paid

## What I found
Looking at the old draws in the database, the old system worked like this:
- **Bronze (2 matches):** a flat 5 CRO (the minimum prize).
- **Silver and up:** the 5 CRO minimum **plus** the tier's share of the pool. For example, draw #2478: Silver 9.18 CRO, Gold 83.28 CRO. That is 5 + pool/5,450 and 5 + pool/274, using the pool of about 22,700 CRO.

The new system only uses the 5 CRO as a **floor**. Silver (pool/5,450 ≈ 4.3 CRO) is below 5, so it gets raised to 5, the same as Bronze. That's why last night's draw #2488 paid 104 Bronze and 8 Silver at 5 CRO each.

## Changes
1. **Prize calculation, same as the old system:**
   - Bronze: 5 CRO.
   - Silver: 5 + pool/5,450.
   - Gold: 5 + pool/274.
   - Jackpot: 5 + (pool/13.65 split between holders).
   - Super Jackpot: 5 + (pool/1.08 split between holders).
2. **Fix draw #2488:** recalculate its 8 Silver prizes with the new rule (about 9.31 CRO each), unless they are already paid.
3. **Draw History page:** each draw shows Total Prizes Paid next to Total Prize Pool.
4. **Draw detail page:** Total Prizes Paid appears under Total Prize Pool.
   - Total Prizes Paid is the sum of every prize awarded in that draw, whether it's pending, claimed or already paid.
5. Update the "How it works" wording if it describes the minimum as a floor.

## Technical details
- Migration: rewrite `lotto_run_draw` so amount = `minimum_prize` for mc=2, and `minimum_prize + pool/divisor` (divided by holder count for 5 and 6) for mc≥3. The tier divisors stay as they are.
- Data fix for draw #2488: an UPDATE on prizes where match_count=3 and paid_at is null.
- Add `totalPaid` (sum of all prize amounts for the draw, any status) to the draw payloads in `lotto.server.ts` (list, latest, by number), and to the `Draw` type. Render it in `DrawRow` and `draws.$drawNumber.tsx`.
- Add a vitest for the prize rule: Bronze is 5, Silver with a 22,719 pool is about 9.17, and Gold is about 87.9.
