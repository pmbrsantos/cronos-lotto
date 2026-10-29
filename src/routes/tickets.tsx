import { createFileRoute } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Balls, Loading, PageHeader, Panel } from "@/components/lotto";
import { Pager, useWalletSession, WalletPanel } from "@/components/WalletPanel";
import { toNums } from "@/lib/admin";
import { fmtDate, fmtNum } from "@/lib/api";
import { getWalletTickets } from "@/lib/wallet";
import { pageCount, TICKETS_PER_PAGE } from "@/lib/wallet-pages";
import { payoutPage } from "@/lib/payout-pagination";

export const Route = createFileRoute("/tickets")({
  staticData: { sitemap: true },
  validateSearch: (s: Record<string, unknown>): { page?: number } => (s["page"] && payoutPage(s["page"]) > 1 ? { page: payoutPage(s["page"]) } : {}),
  head: () => ({
    meta: [
      { title: "My Tickets — CRO Lotto" },
      { name: "description", content: "Connect your Cronos wallet to see your active CRO Lotto tickets for the next draw." },
      { property: "og:title", content: "My Tickets — CRO Lotto" },
      { property: "og:description", content: "See your active CRO Lotto tickets — 1 ticket per 200 CRO staked." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Tickets,
});

function Tickets() {
  const w = useWalletSession();
  const { session } = w;
  const page = Route.useSearch().page ?? 1;
  const navigate = Route.useNavigate();
  const t = useQuery({ queryKey: ["walletTickets", session?.address, page], enabled: !!session, placeholderData: keepPreviousData, queryFn: () => getWalletTickets(session!, page, TICKETS_PER_PAGE) });
  const total = t.data?.total ?? 0;
  return (
    <>
      <PageHeader title="My Tickets" subtitle="Connect your wallet to see your tickets for the next draw" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <WalletPanel w={w} />
        {session && (
          <Panel>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><div className="text-sm text-muted-foreground">Active tickets</div><div className="text-gold text-3xl font-bold">{t.data ? fmtNum(total) : "—"}</div></div>
              <div className="text-sm text-muted-foreground">1 ticket per 200 CRO staked</div>
            </div>
            <div className="mt-6 space-y-2">
              {t.isLoading ? <Loading /> : t.isError ? <p className="text-muted-foreground">Couldn't load tickets right now. Please try again.</p> : t.data?.tickets.length === 0 ? (
                <p className="text-muted-foreground">No active tickets yet — stake at least 200 CRO to join the next draw.</p>
              ) : t.data?.tickets.map((x) => (
                <div key={x.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-secondary px-4 py-3">
                  <Balls size="sm" numbers={toNums(x.numbers)} />
                  <span className="text-xs text-muted-foreground">{x.type} · {fmtDate(x.createdAt)}</span>
                </div>
              ))}
            </div>
            <Pager page={page} pages={pageCount(total, TICKETS_PER_PAGE)} total={total} onPage={(p) => navigate({ search: p > 1 ? { page: p } : {} })} />
          </Panel>
        )}
      </div>
    </>
  );
}
