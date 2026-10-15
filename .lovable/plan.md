# Connect the payout script to the new site

## What I checked
- The script's API file (TedLottoApi.ts) calls `SERVER + /admin/lotto/prizes/not-completed` and `SERVER + /admin/lotto/prizes/complete`. It logs in with HTTP_USERNAME and HTTP_PASSWORD. The new site already answers both addresses in the same format, so this file needs no changes.
- The site doesn't have the payout login saved yet, so it would refuse the script right now.
- The stake call in index.ts (line 58, `lotto.tedcrypto.io/api/wallet/stake`) has no match on the new site. It isn't needed, because the site refreshes all stakes every day on its own.

## What I will do
1. Open a secure form for **PAYOUT_USERNAME** and **PAYOUT_PASSWORD**. Use a new password here, because the current one was shared in chat.
2. Test both payout addresses with that login: an empty request to "mark as paid" must not change any prize, and a wrong password must be refused.

## Your changes on the payout server
1. In `/home/cronquerors/lotto-scripts/.env`:
   - `SERVER=https://cronoslotto.com/api/public/lotto`
   - `HTTP_PASSWORD=` the same new password you enter in the form (keep `HTTP_USERNAME`)
2. In `src/index.ts`, delete the `https.get(... lotto.tedcrypto.io/api/wallet/stake ...)` block (lines 58–62).
3. Leave the cron line unchanged.
4. Run it once by hand, `cd /home/cronquerors/lotto-scripts && ts-node src/index.ts cryptoorgchain`. Then check `send_prize.log` and Admin → Prizes.

## Security note
- KEYRING_PASSWORD protects the payout wallet's key and was shared in this chat. If the wallet holds real funds, change that keyring password on the server. It is never stored in this app.

## Before going live
- Publish first, then turn off payouts on the old site so no prize is paid twice.
