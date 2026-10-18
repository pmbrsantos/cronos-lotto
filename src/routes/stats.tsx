import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Hash, Ticket, Trophy, Users } from "lucide-react";
import { DrawRow, PageHeader, Panel, StatCard } from "@/components/lotto";
import { drawsQuery, fmtNum, statsQuery, TIERS } from "@/lib/api";

export const Route = createFileRoute("/stats")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Statistics — CRO Lotto" },
      { name: "description", content: "Live CRO Lotto statistics: total draws, active tickets, eligible wallets and prize distribution." },
      { property: "og:title", content: "Statistics — CRO Lotto" },
      { property: "og:description", content: "Overall CRO Lotto performance and metrics." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Stats,
});

function Stats() {
  const { data: s } = useQuery(statsQuery);
  const { data: draws } = useQuery(drawsQuery(5, 0));
  return (
    <>
      <PageHeader title="Statistics" subtitle="Overall lottery performance and metrics" />
      <div className="mx-auto max-w-6xl space-y-6 px-4 pb-16">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard icon={<Trophy className="h-5 w-5" />} value={s ? fmtNum(s.totalDraws) : "—"} label="Total Draws" />
          <StatCard icon={<Ticket className="h-5 w-5" />} value={s ? fmtNum(s.activeTickets) : "—"} label="Active Tickets" />
          <StatCard icon={<Users className="h-5 w-5" />} value={s ? fmtNum(s.eligibleWallets) : "—"} label="Eligible Wallets" />
          <StatCard icon={<Hash className="h-5 w-5" />} value={s ? `#${fmtNum(s.latestDrawNumber)}` : "—"} label="Latest Draw" />
        </div>
        <Panel>
          <h2 className="text-xl font-bold">Prize Distribution</h2>
          <div className="mt-5 space-y-4">
            {TIERS.map((t) => (
              <div key={t.match}>
                <div className="flex justify-between text-sm"><span>{t.name} ({t.match}/6)</span><span className="font-semibold">{t.share}</span></div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
                  <div className="bg-gold h-full rounded-full" style={{ width: `${Math.max(100 / t.divisor, 1)}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Panel>
        <div>
          <h2 className="mb-3 text-xl font-bold">Recent Draws</h2>
          <div className="space-y-3">{draws?.map((d) => <DrawRow key={d.id} draw={d} />)}</div>
        </div>
      </div>
    </>
  );
}
