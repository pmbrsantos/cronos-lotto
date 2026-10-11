# Make Crypto.com Onchain Extension sign-in work with a Ledger

## Why "Invalid signature"
Ledger devices can only sign the older "amino" format. When the app asks for the newer "direct" format, the extension quietly has the Ledger sign it as amino instead. The server then checks it as "direct", the two don't match, and it answers "Invalid signature". So the Ledger did sign correctly. The server was just checking the wrong format.

## Answer: go back one step, not to the old site
We go back to the **previous secure version**: the sign-in proof in amino format. Earlier, Confirm only seemed broken because your Ledger wasn't connected. We don't go back to the old site's method, which only connected and never signed.

The proof stays as it is now:
- A 0.00000001 CRO transfer back to your own wallet, a small fee, and the sign-in text with the one-time code in the Memo.
- Account number and transaction count set to 0, so the network always rejects it. It is never sent, no CRO moves and no fee is charged.
- One-time code, 5-minute expiry and the server's signature check stay in place.

## Changes
1. **Crypto.com Onchain Extension** signs the amino proof (Ledger-compatible) instead of the direct one.
2. **Server safety net:** if a wallet still returns a direct-format response, the server also checks it as amino, so a Ledger works either way.
3. **Clearer error:** "Invalid signature" will say which format was checked.

Keplr, Keplr Mobile and Ult App are unchanged.

## How to test
Connect and unlock your Ledger with the Cronos/Crypto.org app open. Then open the preview in its own tab, go to My Prizes, choose Crypto.com Onchain Extension, press Confirm and approve on the Ledger.

## Technical details
- `src/lib/wallet.ts`: for `kind === "leap"`, use `signAmino(proofDoc)` first (`scheme: "amino-proof"`); keep `signDirect` only when `signAmino` is missing.
- `src/lib/lotto.server.ts` `checkSigned`: for `direct-proof`, if `verifyDirectProof` fails, decode body memo/msg and try `verifyAminoProof` with the equivalent amino doc using the challenge's account number/sequence, and also with 0/0.
- Error text includes the scheme that was checked.
