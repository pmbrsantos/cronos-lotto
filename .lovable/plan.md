# Make draws follow the TedLotto rules exactly

## What I found (the rules are NOT respected today)

1. **Wrong way of counting matches (main cause of too many winners).** The rules say a ticket wins only if its numbers match the winning ticket **in order, from the first number** (winning 5-3-7-8-0-1: 5-3-x-x-x-x = 2 matches, 5-3-7-x-x-x = 3, etc.). The app currently counts **any shared number in any position**. With 6 numbers out of 16, sharing 3 or more anywhere happens to a large share of tickets, which is why so many won.
2. **Wrong prize amounts.** The rules give each winning ticket a fixed slice of the pool:
   - Bronze (2 in order): 1/27,171 of the pool
   - Silver (3): 1/5,450
   - Gold (4): 1/274
   - Jackpot (5): 1/13.65, split between holders
   - Super Jackpot (6): 1/1.0836, split between holders

   The app instead splits fixed percentages (92.29 / 7.33 / 0.33 / 0.05 %) among all winners of a tier, and has no Bronze tier at all.
3. **Leftovers roll over** — unchanged: whatever isn't won stays in the pool wallet for the next draw.

Expected result with ~609 tickets: about 2 Bronze, rarely a Silver, almost never higher — matching the published odds (1/273, 1/4,370, 1/70,000...).

## Changes

- Count matches from the first number, stopping at the first difference.
- Prizes from 2 matches up, with the per-ticket fractions above; Jackpot and Super Jackpot divided among holders of that ticket.
- Keep the 5 CRO minimum prize (the rules mention a per-chain minimum), so every winner gets at least that.
- Update the "How it works" page and Draw details "Pool Share" column to show the real tiers (Bronze to Super Jackpot) and odds.
- Test with a simulated draw on current tickets (rolled back, nothing saved) and show you the winner count before you run another real one.

## Technical details

- Migration: replace `lotto_match_count` with a sequential prefix count over `-`-separated parts; rewrite `lotto_run_draw` to use `mc >= 2` and per-ticket fractions (`pool/27171`, `pool/5450`, `pool/274`; `pool/13.65/cnt`, `pool/1.08355343/cnt`), floor at `minimum_prize`.
- Update `TIERS` in `src/lib/api.ts` (name, match, share text) used by how-it-works and draw detail pages.
