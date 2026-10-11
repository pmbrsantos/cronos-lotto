# Fix Crypto.com Onchain Extension sign-in

## What the screenshot shows
The sign-in text now appears under Messages, but Confirm still won't finish the sign-in. 

## Likely cause (found in your old site's code)
Your old site, which signs in fine with this extension, talks to it through its own connection point (`window.cdc_wallet.cosmos`). The new app has been using a different connection point (`window.leap`), which the extension also offers for compatibility, and that one fails on Confirm. That explains both problems: the empty Messages screen at first, then the Confirm that won't work.

## Changes
1. **Use the extension's own connection point.** Connect, read the address and sign through `window.cdc_wallet.cosmos`, as the old site did. Keep `window.leap` only as a backup for older extension versions.
2. **Send the same sign-in request as the old site.** Use the plain "sign this message" request again (the old site's method), with the same default options the old site's wallet library used (no fee setting, no memo, skip balance check). Drop the workaround that sends it as a regular signing request.
3. **Detect the extension correctly.** The wallet list shows "Crypto.com Onchain Extension" when `cdc_wallet` is present, not only `leap`. Keep the short pause between the connect window and the signing window.
4. **Clearer error.** If the extension rejects or closes, show its actual message in the red note so the next screenshot tells us exactly what happened.

Keplr extension, Keplr Mobile and Ult App are unchanged.

## How to test
Open the preview in its own tab, go to My Prizes, choose Crypto.com Onchain Extension, approve the connect window, then press Confirm on the sign-in window. If you previously approved the preview site in the extension, remove it from the extension's connected sites first.

## Technical details
- `src/lib/wallet.ts`: `provider("leap")` resolves `window.cdc_wallet?.cosmos ?? window.leap`; `availableExtensions()` checks both; `sign()` uses `signArbitrary` for all extensions (remove the `signAmino` ADR-36 branch); set `defaultOptions` as before.
- Server-side ADR-36 check is unchanged; `signArbitrary` produces the same signature format.
- I can't test with the real extension, so this needs your confirmation.
