import { ChevronLeft, ChevronRight, LogOut, RefreshCw, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Panel } from "@/components/lotto";
import { WalletDialog } from "@/components/WalletDialog";
import { fmtCRO, shortAddr } from "@/lib/api";
import { authenticate, clearSession, connectExtension, loadSession, refreshStake, type WalletKind, type WalletSession } from "@/lib/wallet";
import type { PhoneApp } from "@/lib/walletconnect";
import { cn } from "@/lib/utils";

export function useWalletSession() {
  const [session, setSession] = useState<WalletSession | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { setSession(loadSession()); }, []);
  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try { await fn(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };
  return { session, setSession, busy, run };
}

type W = ReturnType<typeof useWalletSession>;

export function WalletPanel({ w }: { w: W }) {
  const { session, setSession, busy, run } = w;
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState<PhoneApp | null>(null);
  const [qrUri, setQrUri] = useState<string | null>(null);
  const signIn = async (kind: WalletKind, a: string) => { setSession(await authenticate(kind, a)); toast.success("Wallet connected"); };
  const onExtension = (k: WalletKind) => { setOpen(false); run("connect", async () => signIn(k, await connectExtension(k))); };
  const onPhoneApp = (app: PhoneApp) => {
    setWaiting(app); setQrUri(null);
    run("connect", async () => {
      try {
        const wc = await import("@/lib/walletconnect");
        wc.setWcApp(app);
        const a = await wc.connectWc((u) => { setQrUri(u); if (wc.isMobileDevice()) window.location.href = wc.walletDeepLink(app, u); });
        setOpen(false);
        await signIn("wc", a);
      } finally { setWaiting(null); setQrUri(null); }
    });
  };
  return (
    <>
      <WalletDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setWaiting(null); }} onExtension={onExtension} onPhoneApp={onPhoneApp} qrUri={qrUri} waiting={waiting} />
      {session ? (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-mono text-sm">{shortAddr(session.address)}</div>
              <div className="text-xs text-muted-foreground">
                Staked: {fmtCRO(session.stakeAmount)} ·{" "}
                <span className={session.isEligible ? "text-success" : "text-destructive"}>{session.isEligible ? "Eligible for draws" : "Not eligible"}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button disabled={!!busy} onClick={() => run("refresh", async () => setSession(await refreshStake(session)))} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm">
                <RefreshCw className={cn("h-4 w-4", busy === "refresh" && "animate-spin")} /> Refresh stake
              </button>
              <button onClick={() => { clearSession(); setSession(null); }} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><LogOut className="h-4 w-4" /> Disconnect</button>
            </div>
          </div>
        </Panel>
      ) : (
        <Panel>
          <div className="flex flex-col items-center gap-3 text-center">
            <button disabled={!!busy} onClick={() => { setWaiting(null); setQrUri(null); setOpen(true); }} className="bg-gold inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-primary-foreground disabled:opacity-60">
              <Wallet className="h-5 w-5" /> {busy === "connect" ? "Check your wallet…" : "Connect Wallet"}
            </button>
            <p className="text-xs text-muted-foreground">Keplr or Crypto.com Onchain Extension on desktop · Keplr Mobile or Ult App on mobile.</p>
          </div>
        </Panel>
      )}
    </>
  );
}

export function Pager({ page, pages, total, onPage }: { page: number; pages: number; total: number; onPage: (p: number) => void }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between gap-2 text-sm text-muted-foreground">
      <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 disabled:opacity-40"><ChevronLeft className="h-4 w-4" /> Previous</button>
      <span>Page {page} of {pages} · {total}</span>
      <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 disabled:opacity-40">Next <ChevronRight className="h-4 w-4" /></button>
    </div>
  );
}
