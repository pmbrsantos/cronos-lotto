import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, RefreshCw, Wallet } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Balls, Loading, PageHeader, Panel } from "@/components/lotto";
import { toNums } from "@/lib/admin";
import { WalletDialog } from "@/components/WalletDialog";
import { fmtCRO, fmtDate, shortAddr } from "@/lib/api";
import { authenticate, claimAll, clearSession, connectExtension, getWalletPrizes, getWalletTickets, loadSession, refreshStake, type WalletKind, type WalletSession } from "@/lib/wallet";
import type { PhoneApp } from "@/lib/walletconnect";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prizes")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "My Prizes — CRO Lotto" },
      { name: "description", content: "Connect your Cronos wallet to see and claim your CRO Lotto prizes." },
      { property: "og:title", content: "My Prizes — CRO Lotto" },
      { property: "og:description", content: "Connect your wallet to see and claim CRO Lotto prizes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Prizes,
});

const VALID = /^cro1[0-9a-z]{38}$/;

function Prizes() {
  const [session, setSession] = useState<WalletSession | null>(null);
  const [addr, setAddr] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [waiting, setWaiting] = useState<PhoneApp | null>(null);
  const [qrUri, setQrUri] = useState<string | null>(null);
  const qc = useQueryClient();
  useEffect(() => { const s = loadSession(); if (s) { setSession(s); setAddr(s.address); } }, []);

  const q = useQuery({ queryKey: ["walletPrizes", addr], enabled: !!session && VALID.test(addr), queryFn: () => getWalletPrizes(session!) });

  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name);
    try { await fn(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(null); }
  };
  const signIn = async (kind: WalletKind, a: string) => {
    const s = await authenticate(kind, a); setSession(s); setAddr(s.address); toast.success("Wallet connected");
  };
  const onExtension = (k: WalletKind) => {
    setOpen(false);
    run("connect", async () => signIn(k, await connectExtension(k)));
  };
  const onPhoneApp = (app: PhoneApp) => {
    setWaiting(app); setQrUri(null);
    run("connect", async () => {
      try {
        const wc = await import("@/lib/walletconnect");
        wc.setWcApp(app);
        const a = await wc.connectWc((u) => {
          setQrUri(u);
          if (wc.isMobileDevice()) window.location.href = wc.walletDeepLink(app, u);
        });
        setOpen(false);
        await signIn("wc", a);
      } finally { setWaiting(null); setQrUri(null); }
    });
  };
  const connect = () => { setWaiting(null); setQrUri(null); setOpen(true); };
  const disconnect = () => { clearSession(); setSession(null); setAddr(""); };
  const claim = () => run("claim", async () => {
    const r = await claimAll(session!);
    toast.success(`Claimed ${r.claimedCount} prize(s) — ${fmtCRO(r.totalAmount ?? 0)}. Payment is sent in the next payout run.`);
    qc.invalidateQueries({ queryKey: ["walletPrizes"] });
  });
  const mine = session && addr === session.address;
  const pending = q.data?.stats.pendingCount ?? 0;

  return (
    <>
      <WalletDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setWaiting(null); }} onExtension={onExtension} onPhoneApp={onPhoneApp} qrUri={qrUri} waiting={waiting} />
      <PageHeader title="My Prizes" subtitle="Connect your wallet to see and claim your winnings" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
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
                <button onClick={disconnect} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm"><LogOut className="h-4 w-4" /> Disconnect</button>
              </div>
            </div>
          </Panel>
        ) : (
          <Panel>
            <div className="flex flex-col items-center gap-3 text-center">
              <button disabled={!!busy} onClick={connect} className="bg-gold inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-primary-foreground disabled:opacity-60">
                <Wallet className="h-5 w-5" /> {busy === "connect" ? "Check your wallet…" : "Connect Wallet"}
              </button>
              <p className="text-xs text-muted-foreground">Keplr or Crypto.com Onchain Extension on desktop · Keplr Mobile or Ult App on mobile.</p>
              {addr && !VALID.test(addr) && <p className="text-sm text-destructive">That doesn't look like a Cronos address (it should start with cro1).</p>}
            </div>
          </Panel>
        )}

        {session && VALID.test(addr) && (q.isLoading ? <Loading /> : q.isError ? <p className="text-center text-muted-foreground">Couldn't load prizes right now. Please try again.</p> : q.data && (
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><div className="text-sm text-muted-foreground">Total won</div><div className="text-gold text-3xl font-bold">{fmtCRO(q.data.stats.totalWon)}</div></div>
              <div className="text-right text-sm text-muted-foreground">
                <div>{q.data.stats.totalPrizes} prizes · {fmtCRO(q.data.stats.totalClaimed)} claimed</div>
                {pending > 0 && <div className="text-primary">{pending} waiting · {fmtCRO(q.data.stats.pendingAmount)}</div>}
              </div>
            </div>
            {mine && pending > 0 && (
              <button disabled={!!busy} onClick={claim} className="bg-gold mt-4 w-full rounded-xl py-3 font-semibold text-primary-foreground disabled:opacity-60">
                {busy === "claim" ? "Check your wallet…" : `Claim ${fmtCRO(q.data.stats.pendingAmount)}`}
              </button>
            )}
            <div className="mt-6 space-y-2">
              {q.data.recentPrizes.length === 0 && <p className="text-muted-foreground">No prizes yet — good luck in the next draw!</p>}
              {q.data.recentPrizes.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border bg-secondary px-4 py-3">
                  <div><div className="text-sm font-medium">{p.tierName}</div><div className="text-xs text-muted-foreground">{fmtDate(p.createdAt)}</div></div>
                  <div className="text-right">
                    <div className="font-semibold text-primary">{fmtCRO(p.amount)}</div>
                    {p.status === "PAID" && p.txHash ? (
                      <a href={`https://www.mintscan.io/crypto-org/tx/${p.txHash}`} target="_blank" rel="noreferrer" className="text-[10px] font-bold tracking-wider text-success underline">PAID</a>
                    ) : (
                      <div className={cn("text-[10px] font-bold tracking-wider", p.status === "PAID" || p.status === "CLAIMED" ? "text-success" : "text-muted-foreground")}>{p.status}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        ))}
        {session && VALID.test(addr) && <MyTickets session={session} />}
      </div>
    </>
  );
}

function MyTickets({ session }: { session: WalletSession }) {
  const t = useQuery({ queryKey: ["walletTickets", session.address], queryFn: () => getWalletTickets(session) });
  return (
    <Panel>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="text-sm text-muted-foreground">My Tickets</div><div className="text-gold text-3xl font-bold">{t.data?.tickets.length ?? "—"}</div></div>
        <div className="text-sm text-muted-foreground">1 ticket per 200 CRO staked</div>
      </div>
      <div className="mt-6 space-y-2">
        {t.isLoading ? <Loading /> : t.isError ? <p className="text-muted-foreground">Couldn't load tickets right now. Please try again.</p> : t.data?.tickets.length === 0 ? (
          <p className="text-muted-foreground">No active tickets yet — stake at least 200 CRO to join the next draw.</p>
        ) : t.data?.tickets.map((x) => (
          <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-secondary px-4 py-3">
            <Balls size="sm" numbers={toNums(x.numbers)} />
            <span className="text-xs text-muted-foreground">{x.type}</span>
          </div>
        ))}
      </div>
    </Panel>
  );
}
