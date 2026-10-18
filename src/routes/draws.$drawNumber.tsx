import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Balls, Loading, Panel } from "@/components/lotto";
import { drawByNumberQuery, drawPrizesQuery, fmtCRO, fmtDate, shortAddr, tierLabel, TIERS } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/draws/$drawNumber")({
  staticData: { sitemap: false },
  head: ({ params }) => ({
    meta: [
      { title: `Draw #${params.drawNumber} — CRO Lotto` },
      { name: "description", content: `Winning numbers, prize breakdown and winners for CRO Lotto draw #${params.drawNumber}.` },
      { property: "og:title", content: `Draw #${params.drawNumber} — CRO Lotto` },
      { property: "og:description", content: `Results of CRO Lotto draw #${params.drawNumber}.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DrawDetail,
});

function DrawDetail() {
  const { drawNumber } = Route.useParams();
  const draw = useQuery(drawByNumberQuery(Number(drawNumber)));
  const prizes = useQuery({ ...drawPrizesQuery(draw.data?.id ?? ""), enabled: !!draw.data });

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 pb-16">
      <Link to="/draws" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Back to Draw History</Link>
      {draw.isError ? <p className="py-16 text-center text-muted-foreground">Draw not found.</p> : !draw.data ? <Loading /> : (
        <>
          <div className="mt-6 text-center">
            <h1 className="text-3xl font-extrabold sm:text-5xl">Draw #{draw.data.drawNumber}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{fmtDate(draw.data.executedAt)}</p>
          </div>
          <Panel className="mt-8 text-center">
            <div className="mb-6 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Winning numbers</div>
            <Balls numbers={draw.data.winningNumbersArray} />
            <div className="mt-8 text-sm text-muted-foreground">Total Prize Pool</div>
            <div className="text-gold text-3xl font-bold">{fmtCRO(draw.data.prizePool)}</div>
            <div className="mt-4 text-sm text-muted-foreground">Total Prizes Paid</div>
            <div className="text-2xl font-bold">{fmtCRO(draw.data.totalPaid ?? 0)}</div>
          </Panel>

          <Panel className="mt-6">
            <h2 className="text-xl font-bold">Prize Breakdown</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-sm">
                <thead className="text-left text-muted-foreground">
                  <tr><th className="py-2">Tier</th><th>Matches</th><th>Pool Share</th><th>Winners</th><th className="text-right">Total Paid</th></tr>
                </thead>
                <tbody className="divide-y">
                  {TIERS.map((t) => {
                    const list = prizes.data?.filter((p) => p.matchCount === t.match) ?? [];
                    const total = list.reduce((s, p) => s + Number(p.amount), 0);
                    return (
                      <tr key={t.match}>
                        <td className="py-3 font-medium">{t.name}</td><td>{t.match}/6</td><td>{t.share}</td><td>{list.length}</td>
                        <td className="text-right">{list.length ? fmtCRO(total) : "-"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Panel>

          <Panel className="mt-6">
            <h2 className="text-xl font-bold">Winners</h2>
            {!prizes.data ? <Loading /> : prizes.data.length === 0 ? <p className="mt-3 text-muted-foreground">No winners this draw.</p> : (
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {prizes.data.map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border bg-secondary px-4 py-3">
                    <div>
                      <div className="font-mono text-sm">{shortAddr(p.walletAddress)}</div>
                      <div className="text-xs text-muted-foreground">{tierLabel(p.matchCount)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-primary">{fmtCRO(p.amount)}</div>
                      <div className={cn("text-[10px] font-bold tracking-wider", p.status === "CLAIMED" ? "text-success" : "text-muted-foreground")}>{p.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
