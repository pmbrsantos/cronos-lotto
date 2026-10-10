<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->
- Lotto data is read directly from the existing CRO Lotto API (src/lib/api.ts) — the original backend is still the source of truth until it is migrated.
- Wallets connect without cosmos-kit, mirroring the staking dashboard project: extensions via injected `window.keplr`/`window.leap` signArbitrary, phones via WalletConnect sign-client with an ADR-36 doc over `cosmos_signAmino` and direct app deep links — cosmos-kit's adapters stalled on the Crypto.com extension and phone apps.
- WalletConnect needs Node built-in shims (buffer, events) via the resolveId plugin in vite.config.ts, plus `src/lib/wallets/polyfill.ts` loaded before sign-client and listed in package.json `sideEffects` — the production build otherwise stubs them out.
