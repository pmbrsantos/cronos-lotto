import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loading, PageHeader, Panel } from "@/components/lotto";
import { Pager, useWalletSession, WalletPanel } from "@/components/WalletPanel";
import { fmtCRO, fmtDate } from "@/lib/api";
import { claimAll, getWalletPrizes } from "@/lib/wallet";
import { pageCount, PRIZES_PER_PAGE } from "@/lib/wallet-pages";
import { payoutPage } from "@/lib/payout-pagination";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prizes")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { page?: number } => (s["page"] && payoutPage(s["page"]) > 1 ? { page: payoutPage(s["page"]) } : {}),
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

function Prizes() {
  const w = useWalletSession();
  const { session, busy, run } = w;
  const page = Route.useSearch().page ?? 1;
  const navigate = Route.useNavigate();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["walletPrizes", session?.address, page], enabled: !!session, placeholderData: keepPreviousData, queryFn: () => getWalletPrizes(session!, page, PRIZES_PER_PAGE) });
  const claim = () => run("claim", async () => {
    const r = await claimAll(session!);
    toast.success(`Claimed ${r.claimedCount} prize(s) — ${fmtCRO(r.totalAmount ?? 0)}. Payment is sent in the next payout run.`);
    qc.invalidateQueries({ queryKey: ["walletPrizes"] });
  });
  const pending = q.data?.stats.pendingCount ?? 0;
  const total = q.data?.total ?? 0;

  return (
    <>
      <PageHeader title="My Prizes" subtitle="Connect your wallet to see and claim your winnings" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <WalletPanel w={w} />
        {session && (q.isLoading ? <Loading /> : q.isError ? <p className="text-center text-muted-foreground">Couldn't load prizes right now. Please try again.</p> : q.data && (
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><div className="text-sm text-muted-foreground">Total won</div><div className="text-gold text-3xl font-bold">{fmtCRO(q.data.stats.totalWon)}</div></div>
              <div className="text-right text-sm text-muted-foreground">
                <div>{q.data.stats.totalPrizes} prizes · {fmtCRO(q.data.stats.totalClaimed)} claimed</div>
                {pending > 0 && <div className="text-primary">{pending} waiting · {fmtCRO(q.data.stats.pendingAmount)}</div>}
              </div>
            </div>
            {pending > 0 && (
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
            <Pager page={page} pages={pageCount(total, PRIZES_PER_PAGE)} total={total} onPage={(p) => navigate({ search: p > 1 ? { page: p } : {} })} />
          </Panel>
        ))}
      </div>
    </>
  );
}
