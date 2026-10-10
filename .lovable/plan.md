# Move the CRO Lotto server into this project

## Today
Right now the app does depend on your old server. Every page (jackpot, draws, stats, prizes), wallet sign-in, claims and the whole Admin area read from and write to it. If that server goes down, the new app stops working.

## Goal
Run everything inside this project using Lovable Cloud (database, sign-in, background jobs), so the old lotto server can be switched off. Prize payouts stay on your separate payout server with its wallet, which is the safer setup.

## What gets rebuilt
1. **Database**: the same records as today: admin users, wallets and their stakes, tickets, draws, prizes, site settings and sync history.
2. **Public data**: jackpot, stats, draw history, draw details and the validator page are read from the new database.
3. **Wallet sign-in and claims**: the same free signed message, now checked by this app.
4. **Admin area**: admin sign-in moves to Lovable Cloud, so you set a fresh password and the forgotten-password problem goes away. The add/remove admin, ban, settings and cancel-expired actions work the same way.
5. **Background jobs** (run on a schedule, replacing the old scheduler):
   - Stake sync: reads delegations to your validator from the Cronos chain and gives 1 ticket per 200 CRO staked.
   - Weekly draw every Thursday at 9PM UTC: picks the winning numbers and creates prizes.
   - Expiring unclaimed prizes.
6. **Payout handoff**: your payout script keeps running every 4 hours. It gets a small secure endpoint here to fetch claimed prizes and mark them as paid. This needs a one-line change to its address.
7. **Supervisor page**: removed, since there are no server processes left to start or stop. It is replaced by a "Jobs" page showing the last sync and draw runs.

## Moving your data
- You export each table from your current database (I'll give you one command), then I import the files.
- Steps: build everything, then import a copy and compare it with the live site, then do a final export, switch over and turn the old server off.
- Until the switch, the live site keeps running as it does now.

## Your part
- Run the export command on your server, twice: once to test, once for the final switch.
- Point the payout script to the new address.
- Keep the mnemonic and payout wallet on your payout server only. It is not copied here.

## Technical details
- Lovable Cloud Postgres tables mirror the Prisma models (User, Wallet, WalletStake, Ticket, Draw, Prize, SiteSettings, SyncJob). Admin users map to Cloud auth with a user_roles table. RLS gives public read access to safe columns only.
- Logic ported from the Hono domain layer into createServerFn handlers. ADR-36 signature checks use @cosmjs/amino. Redis cache is dropped.
- Cron: pg_cron + pg_net call /api/public/jobs/* routes, protected by a shared secret.
- Payout API: /api/public/payouts with bearer secret auth.
- Draw randomness: crypto.getRandomValues, with the seed stored for each draw so results can be audited.
- The frontend switches src/lib/api.ts and src/lib/admin.ts from the old server to server functions.
