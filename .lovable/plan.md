# Secure wallet sign-in that the Crypto.com Onchain Extension can confirm

## What's going on
Your screenshot shows the extension now displays the sign-in text, but Confirm stays locked. The staking dashboard project never asks this extension to "sign a message"; it only asks it to sign normal network transactions (delegate, claim rewards), and those confirm fine. So the extension seems unable to confirm plain-message signing: the request shows a 0 CRO fee and a message type it doesn't recognise. Keplr can do it; the Crypto.com extension apparently can't.

## The fix: a "sign-in proof" the extension understands
For the Crypto.com Onchain Extension, the app asks it to sign something shaped like a normal network transaction. The extension shows it the way it shows the dashboard's transactions, so Confirm should work.
- **Network:** Cronos POS (the real network, not blank).
- **Memo:** the readable sign-in text, for example "CRO Lotto sign-in · cronoslotto.com · code 7F3K…".
- **Message:** a tiny transfer of 0.00000001 CRO from your wallet back to your own wallet. Nothing goes to anyone else.
- **Network fee:** a normal small fee is shown because the extension needs one before it will confirm.
- **It is never sent to the network,** so no CRO moves and no fee is charged. The app only checks your signature. It also can't be sent by anyone later: it's built with account details the network will always reject.
- A note under the wallet buttons explains this before the window opens.

Keplr, Keplr Mobile and Ult App keep the plain "sign this message" request, which already works for them.

## Extra security, for every wallet
1. **One-time codes from the server.** Before each sign-in or claim, the server issues a random code that works only once and expires after 5 minutes. The signed text includes the code, the site name, the action (sign in or claim all prizes) and your address. Right now the app writes the time itself, and an old signature could be reused. With these codes, a copied signature is useless.
2. **The server checks everything:** the code was issued for this address and this action, it hasn't been used or expired, the site name matches, and the signature matches the address. For the extension's proof, it also checks that the transfer goes back to your own address and that the proof can't be sent to the network.
3. **Claims need a fresh signature,** as they do now, but now with a one-time code.

## How to test
Open the preview in its own tab, go to My Prizes and choose Crypto.com Onchain Extension. The second window should show Cronos POS, the sign-in memo and a self-transfer, and Confirm should press. I can't test with the real extension, so please send a screenshot if it still won't confirm.

## Technical details
- New table `wallet_challenges` (nonce, address, purpose `login|claim`, expires_at, used_at). Server-only, RLS on, no client policies. Expired rows are cleaned up by the sync job.
- New endpoint `POST /wallet/challenge {address, purpose}` returns `{nonce, message}`. `/wallet/authenticate` and `/wallet/claim/:address` atomically consume the nonce (`update … where used_at is null and expires_at > now() returning`) and reject a mismatched address, purpose or domain.
- Extension path (`kind === "leap"`, `window.cdc_wallet.cosmos ?? window.leap`): `signAmino(CHAIN_ID, addr, doc, { preferNoSetFee: true, preferNoSetMemo: true })` with `chain_id: crypto-org-chain-mainnet-1`, `account_number: "0"`, `sequence: "0"`, fee `{amount:[{denom:"basecro",amount:"5000"}], gas:"200000"}`, msgs `[cosmos-sdk/MsgSend from=to=addr, 1 basecro]`, memo = challenge message. The client sends back the `signed` doc plus signature, tagged `scheme: "amino-proof"`.
- Server `verifyAminoProof`: strict shape check (chain id, account_number/sequence "0", a single self-send of 1 basecro, memo equals the issued message), then serialise the way cosmjs `serializeSignDoc` does (sorted keys, `<>&` escaped) and verify secp256k1 against the pubkey-derived address. Any fee the wallet adjusted is accepted, because the signed doc is checked as returned.
- `verifyAdr36` is unchanged for Keplr and WalletConnect. Both schemes go through the same nonce check.
- Files: `src/lib/wallet.ts`, `src/lib/adr36.server.ts` (add amino-proof verify), `src/lib/lotto.server.ts`, one migration, and a small note in `src/components/WalletDialog.tsx`.
