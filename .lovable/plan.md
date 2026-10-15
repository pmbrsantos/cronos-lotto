# Connect the payout script to the new site

## Current state
- The site already has the two payout addresses the script uses, at the same paths as the old server:
  - `GET  https://cronoslotto.com/api/public/lotto/admin/lotto/prizes/not-completed` lists claimed, unpaid prizes grouped by wallet
  - `POST https://cronoslotto.com/api/public/lotto/admin/lotto/prizes/complete` with `{ "draw_prizes_ids": [...], "tx_hash": "..." }` marks them paid
- Both use a username and password (Basic auth). **That username and password haven't been saved on the site yet**, so right now every request from the script is refused.

## What I will do
1. Ask you to save two secrets securely: **PAYOUT_USERNAME** and **PAYOUT_PASSWORD**. You can reuse the ones the script already has, so the script's login settings stay the same.
2. Test both addresses with those details, using an empty test run that doesn't mark any real prize as paid.

## Your changes on the payout server
- The cron line stays exactly as it is.
- In the script's settings (usually `/home/cronquerors/lotto-scripts/.env`, or the lotto/cryptoorgchain config), change the lotto API base address:
  - from: `https://lotto-cro.tedcrypto.io`
  - to: `https://cronoslotto.com/api/public/lotto`
- If you change the username or password, update those settings too.
- Test it once by hand: `cd /home/cronquerors/lotto-scripts && ts-node src/index.ts cryptoorgchain`. Then check `send_prize.log`, and check Admin → Prizes, where paid prizes show their transaction.
- The mnemonic and payout wallet stay on your server only.

## Before you go live
- Publish first, so the new addresses are live on cronoslotto.com.
- Turn off the old server's payout source, so prizes aren't paid twice from two lists. 319 old pending prizes were imported, so already-paid ones aren't repeated.
