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
- Wallet libraries need browser shims for Node built-ins (buffer, events) via the resolveId plugin in vite.config.ts, plus `src/lib/wallets/polyfill.ts` loaded before `WalletKit` and listed in package.json `sideEffects` — the production build otherwise stubs them out and the wallet picker crashes.
