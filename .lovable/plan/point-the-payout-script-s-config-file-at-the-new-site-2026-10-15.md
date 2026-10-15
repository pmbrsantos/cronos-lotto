# Point the payout script's config file at the new site

## Why it still uses the old address
The script reads the site address from the `config` file (`tedlotto.server`), not from `.env`. Your log confirms it: it still calls `https://lotto.tedcrypto.io/...`, and that site refuses the new password (401).

## Your changes (on the payout server, nothing changes in the app)
In the `config` file, edit the `tedlotto:` section:

```text
tedlotto:
  server: https://cronoslotto.com/api/public/lotto
  username: cronquerorsnode        (same username you entered in the secure form)
  password: <the new password you entered in the secure form>
```

- The script uses `tedlotto.password` from `config` first and only reads `HTTP_PASSWORD` from `.env` if that line is empty. Put the new password in one of those places: either fill in `tedlotto.password`, or leave it empty and set `HTTP_PASSWORD` in `.env`.
- Leave `wallet`, `chain` and `node` as they are.
- Publish the site first if you haven't yet, because `cronoslotto.com` only answers after publishing.
- Run it again: `cd /home/cronquerors/lotto-scripts && ts-node src/index.ts cryptoorgchain`.

## What a good run looks like
`Fetching cryptoorgchain prizes... https://cronoslotto.com/api/public/lotto/admin/lotto/prizes/not-completed?...`, then `No prizes to be paid!`, since no prizes are waiting right now.

If you still get 401, the username or password in `config` doesn't match what you saved in the form. I can open the form again so you can re-enter them.
