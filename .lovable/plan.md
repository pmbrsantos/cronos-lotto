# Connect the payout script to the new site

## What the script does (from index.ts)
- Logs in to the lotto site with `configuration.tedlotto.server`, `username` and `password` (or `HTTP_PASSWORD`).
- Fetches claimed prizes with `lottoApi.getPrizesToBePaid(...)`, pays each wallet, then reports back with `lottoApi.flagAsPaid(...)`.
- Calls the old site directly at line 58: `https://lotto.tedcrypto.io/api/wallet/stake?address=...`.

## Site side (I will do)
1. Ask you to save **PAYOUT_USERNAME** and **PAYOUT_PASSWORD** in a secure form. They aren't saved yet, so the site refuses the script for now. Use the same values that are in the script's config.
2. Check the exact web addresses the script calls. They live in the `TedLottoApi` class, which wasn't in the file you sent. Please also send that file (the lotto API client in `lotto-scripts/src`). I'll make the site answer those addresses exactly, so the script itself doesn't need code changes.
3. Make sure the site accepts the stake refresh the script sends after each payment. If the script doesn't need it, you can skip this.
4. Test with your login details without marking any real prize as paid.

## Your changes on the payout server
- The cron line stays the same.
- In the script's config, set `tedlotto.server` to `https://cronoslotto.com/api/public/lotto`. Keep the username and password the same as the secrets.
- In `index.ts` line 58, replace `https://lotto.tedcrypto.io` with `https://cronoslotto.com/api/public/lotto`, or remove that call.
- Run it once by hand: `cd /home/cronquerors/lotto-scripts && ts-node src/index.ts cryptoorgchain`. Then check `send_prize.log` and Admin → Prizes.
- The mnemonic and wallet stay on your server.

## Before going live
- Publish first. Then switch off the old site's payout list, so no prize is paid twice.
