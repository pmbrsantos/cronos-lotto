# Admin links, grouped tickets, and My Tickets for players

## 1. Admin → Prizes: link paid prizes to their payment
- A PAID status badge becomes a link that opens the payment on Mintscan (`mintscan.io/crypto-org/tx/<hash>`) in a new tab.
- The transaction code is already sent to this page, so only the display changes.

## 2. Admin → Draws: link to each draw's page
- The draw number (#2489, etc.) becomes a link to the public draw details page (`/draws/<number>`). It opens in a new tab so the admin page stays open.

## 3. Admin → Tickets: group by wallet
- One row per wallet: address, number of active tickets, stake, newest ticket date.
- Each row has a **Details** button. It opens that wallet's tickets (numbers, Auto/Custom, created) directly under its row, the same way Payouts details work now.
- A search box filters by address. The list is paged (Previous/Next, 50/100/All per page), like Payouts.
- The server works out the wallet totals, so every wallet shows up, not only the newest 1,000 tickets.

## 4. Players: see their own tickets in My Prizes
- Add a **My Tickets** section to the My Prizes page, shown under the prizes when the wallet is signed in. It lists the active tickets (numbers as balls, Auto/Custom), shows the total, and says "1 ticket per 200 CRO staked".
- It uses the same private, signed-in access as prizes, so only the wallet owner can see their tickets. The bottom menu doesn't change.

## Technical details
- `admin.prizes.tsx`: wrap the PAID badge in an anchor using `r.transactionHash`.
- `admin.draws.tsx`: `<Link to="/draws/$drawNumber" params target="_blank">`.
- `lotto.server.ts`:
  - New `GET /api/admin/tickets/wallets` (limit/offset/search). It groups active tickets by wallet and returns `{wallets, total}`; a small SQL function or view keeps the counting in SQL.
  - New `GET /api/admin/tickets/wallet/:address` for the expanded rows.
  - New `POST /wallet/tickets/:address`, guarded by `walletTokenValid` like `/wallet/prizes`.
- Reuse `AdminTable` `expandedRow` and the `payout-pagination` helpers. Add `getWalletTickets(session)` in `wallet.ts`.
- Tests: one that the owner ticket endpoint rejects requests without a valid wallet token (401), and one that grouping counts tickets per wallet correctly.
