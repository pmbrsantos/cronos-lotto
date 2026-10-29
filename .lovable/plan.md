# Separate My Prizes and My Tickets, with pages

## What changes for players
- **Two buttons at the top right:** "My Tickets" and "My Prizes", side by side. On phones they shrink to icons so they fit next to the logo.
- **My Prizes page:** only prizes. Totals and the Claim button stay at the top. The list shows every prize (today only the newest 25 show), 25 per page, with Previous/Next and "Page X of Y".
- **My Tickets page (new):** only tickets, with your stake, total ticket count, and "1 ticket per 200 CRO staked". The list is paged too (50 per page), so big wallets can see all their tickets, not just the newest 5,000.
- Both pages use the same wallet connection. Connect once on either page and the other one already knows you. Both stay private to the wallet owner.
- The page number is kept in the address bar, so reloading keeps you on the same page.

## Technical details
- `SiteLayout.tsx`: replace the single My Prizes link with two links (`/tickets`, `/prizes`; Ticket and Wallet icons; labels hidden below `sm`).
- Move the connect/disconnect/refresh-stake panel and the wallet dialog logic out of `prizes.tsx` into a shared `WalletPanel` component used by both pages.
- New route `src/routes/tickets.tsx` with its own head() and `sitemap: true`; `validateSearch` for `page`. Remove the MyTickets block from `prizes.tsx`.
- `lotto.server.ts`:
  - `/wallet/prizes/:address` accepts `limit`/`offset` in the body and returns `{prizes, total}` alongside the existing totals (counted with `.range`); totals stay computed over all prizes.
  - `/wallet/tickets/:address` accepts `limit`/`offset`, returns `{tickets, total}`; the 5,000 cap goes away.
  - Both keep the `walletTokenValid` check.
- `wallet.ts`: `getWalletPrizes(session, page)` / `getWalletTickets(session, page)`.
- Reuse the `payout-pagination` helpers for page math.
- Tests: paging returns every prize/ticket across pages with correct totals; both endpoints still refuse requests without a valid wallet token (401).
