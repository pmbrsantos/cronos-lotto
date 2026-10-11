# Make Confirm work in the Crypto.com Onchain Extension: sign the way the staking dashboard does

## What's different from the staking dashboard
Your staking dashboard's transactions confirm in this extension. Comparing its code with this app shows two differences in how the request is sent:

1. **Signing format.** The dashboard uses the extension's newer "direct" signing, which its wallet library picks automatically. This app uses the older "amino" format. The extension now shows our request correctly and lights up Confirm, but clicking does nothing. That fits an extension whose older signing path is broken.
2. **Account details.** The dashboard fills in your real account number and transaction count from the network. This app sends zeros. The extension may check these when you press Confirm and silently stop.

## The fix
For the Crypto.com Onchain Extension, the app sends the sign-in proof exactly the way the dashboard sends a transaction:
- "Direct" signing, the same format the dashboard uses.
- Your real account number and transaction count, read from the network by the server.
- The same content as now: a 0.00000001 CRO self-transfer, the small fee and the sign-in text in the Memo.

**It still can never be sent.** The proof carries an expiry block that the network passed long ago (block 1), so the network rejects it outright. No CRO moves and no fee is charged. The server checks that the expiry is there and refuses any proof without it.

The one-time codes and all the other checks stay as they are. Keplr, Keplr Mobile and Ult App are unchanged.

## If it still doesn't confirm
The red note will show the extension's own reason if it reports one. I'll also add a small "Details" line with the format that was tried, so your screenshot tells me exactly where it stopped.

## How to test
Open the preview in its own tab, go to My Prizes, choose Crypto.com Onchain Extension and press Confirm. Once it works, I'll check the signature it returns against the server, end to end.

## Technical details
- `/wallet/challenge` also returns `accountNumber` and `sequence` from `GET /cosmos/auth/v1beta1/accounts/{addr}` (handles BaseAccount and vesting wrappers; returns "0"/"0" if the account isn't on chain yet). Both are stored on the challenge row (new nullable columns).
- Client (`kind === "leap"`): build `TxBody { messages: [Any(/cosmos.bank.v1beta1.MsgSend self→self 1 basecro)], memo: message, timeout_height: 1 }` and `AuthInfo { signer_infos: [{ public_key: Any(/cosmos.crypto.secp256k1.PubKey), mode_info: single DIRECT, sequence }], fee: 5000basecro / 200000 gas }`, then call `p.signDirect(CHAIN_ID, addr, { bodyBytes, authInfoBytes, chainId, accountNumber: BigInt })` with `preferNoSetFee`. Send back the returned `signed.bodyBytes` / `signed.authInfoBytes` (base64) with `scheme: "direct-proof"`. Fall back to the current amino proof if `signDirect` is missing.
- Minimal hand-written protobuf writer/reader (varint, length-delimited) in a shared browser-safe module. No new dependency.
- Server `verifyDirectProof`: decode bodyBytes; require exactly one MsgSend from=to=signer, amount 1 basecro, memo equal to the issued message, timeout_height = 1, no extension options. Rebuild `SignDoc { body_bytes, auth_info_bytes, chain_id, account_number }` with the challenge's account number, then verify secp256k1 over sha256(SignDoc) against the pubkey-derived address.
- Migration: add `account_number text`, `sequence text` to `wallet_challenges`.
- Files: `src/lib/wallet.ts`, new `src/lib/proto.ts`, `src/lib/adr36.server.ts`, `src/lib/lotto.server.ts`, one migration.
