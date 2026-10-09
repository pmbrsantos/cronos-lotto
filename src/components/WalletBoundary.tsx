import { Component, type ReactNode } from "react";

// Keeps a wallet-library failure from crashing the whole page; shows the reason instead.
export class WalletBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  override componentDidCatch(error: Error) { console.error("Wallet error:", error); }
  override render() {
    if (this.state.error) {
      return (
        <div className="mx-auto mt-4 max-w-3xl rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Wallet options couldn't load: {this.state.error.message}
        </div>
      );
    }
    return this.props.children;
  }
}
