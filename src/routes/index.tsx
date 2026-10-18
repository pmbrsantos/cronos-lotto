import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Calendar, Hash, Sparkles, Star, Ticket, Trophy, Users } from "lucide-react";
import { Balls, Loading, Panel, StatCard } from "@/components/lotto";
import { drawPrizesQuery, fmtCRO, fmtDate, fmtNum, jackpotQuery, latestDrawQuery, shortAddr, statsQuery, tierLabel, TIERS } from "@/lib/api";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "CRO Lotto - No-Loss Lottery on Cronos" },
      { name: "description", content: "CRO Lotto is a no-loss lottery on the Cronos network. Stake CRO with our validator and earn lottery tickets automatically." },
      { property: "og:title", content: "CRO Lotto - No-Loss Lottery on Cronos" },
      { property: "og:description", content: "Stake CRO, earn tickets, win prizes. Your stake is never at risk." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  ["Stake CRO", "Delegate your CRO to our validator on the Cronos network."],
  ["Get Tickets", "Tickets are automatically generated. Every 200 CRO staked = 1 ticket."],
  ["Await the Draw", "Draws happen on a regular schedule with provably fair number generation."],
  ["Win Prizes", "Match numbers to win. Your stake is never at risk - it's a no-loss lottery."],
];

function Index() {
  const jackpot = useQuery(jackpotQuery);
  const stats = useQuery(statsQuery);
  const latest = useQuery(latestDrawQuery);
  const prizes = useQuery({ ...drawPrizesQuery(latest.data?.id ?? ""), enabled: !!latest.data });
  const counts = (m: number) => prizes.data?.filter((p) => p.matchCount === m).length ?? 0;
  const winners = (prizes.data ?? []).filter((p) => p.matchCount >= 2).sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 6);

  return (
    <>
      <section className="bg-glow px-4 pb-12 pt-14 text-center sm:pt-24">
        <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent px-3 py-1 text-sm text-accent-foreground">
          <Sparkles className="h-4 w-4" /> No-Loss Lottery on Cronos
        </span>
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-7xl">Current Jackpot</h1>
        <div className="text-gold mt-2 text-5xl font-extrabold tracking-tight sm:text-8xl">
          {jackpot.data ? fmtCRO(jackpot.data.balance) : "—"}
        </div>
        <p className="mt-5 text-muted-foreground">Draws happen every Thursday at 9PM UTC</p>
        <Link to="/how-it-works" className="bg-gold shadow-gold mt-8 inline-flex items-center gap-2 rounded-xl px-6 py-3.5 font-semibold text-primary-foreground">
          How to Participate <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={<Ticket className="h-5 w-5" />} value={stats.data ? fmtNum(stats.data.activeTickets) : "—"} label="Active Tickets" />
        <StatCard icon={<Users className="h-5 w-5" />} value={stats.data ? fmtNum(stats.data.eligibleWallets) : "—"} label="Eligible Wallets" />
        <StatCard icon={<Trophy className="h-5 w-5" />} value={stats.data ? fmtNum(stats.data.totalDraws) : "—"} label="Total Draws" />
        <StatCard icon={<Hash className="h-5 w-5" />} value={stats.data ? fmtNum(stats.data.latestDrawNumber) : "—"} label="Latest Draw" />
      </section>

      <section className="mx-auto max-w-5xl px-4 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Latest Draw Results</h2>
        <p className="mt-2 text-center text-muted-foreground">The most recent draw</p>
        {!latest.data ? <Loading /> : (
          <Panel className="mt-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-2xl font-bold">Draw #{latest.data.drawNumber}</h3>
              <span className="flex items-center gap-2 text-sm text-muted-foreground"><Calendar className="h-4 w-4" />{fmtDate(latest.data.executedAt)}</span>
            </div>
            <div className="my-8"><Balls numbers={latest.data.winningNumbersArray} /></div>
            <div className="text-center text-sm text-muted-foreground">Total Prize Pool</div>
            <div className="text-gold text-center text-3xl font-bold">{fmtCRO(latest.data.prizePool)}</div>
            <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
              {TIERS.map((t) => (
                <div key={t.match} className="rounded-xl border bg-secondary p-4 text-center">
                  <div className="flex items-center justify-center gap-1 text-xs text-primary"><Trophy className="h-3.5 w-3.5" />{t.name}</div>
                  <div className="mt-1 text-xl font-bold">{counts(t.match)}</div>
                  <div className="text-xs text-muted-foreground">{t.match}/6 matches</div>
                </div>
              ))}
            </div>
            <div className="mt-6 text-center">
              <Link to="/draws/$drawNumber" params={{ drawNumber: String(latest.data.drawNumber) }} className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
                View Full Details <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </Panel>
        )}
      </section>

      {winners.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 text-center">
          <div className="flex items-center justify-center gap-2 text-sm font-semibold uppercase tracking-widest text-primary"><Star className="h-4 w-4" /> Recent Winners <Star className="h-4 w-4" /></div>
          <h2 className="mt-2 text-3xl font-bold sm:text-4xl">Congratulations!</h2>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {winners.map((w) => (
              <Panel key={w.id} className="text-left sm:p-5">
                <div className="font-mono text-sm">{shortAddr(w.walletAddress)}</div>
                <div className="mt-1 text-xs text-muted-foreground">{tierLabel(w.matchCount)}</div>
                <div className="mt-2 text-xl font-bold text-primary">{fmtCRO(w.amount)}</div>
              </Panel>
            ))}
          </div>
        </section>
      )}

      <section className="border-t bg-card/40 px-4 py-16">
        <div className="mx-auto max-w-7xl text-center">
          <h2 className="text-3xl font-bold sm:text-4xl">How It Works</h2>
          <p className="mt-2 text-muted-foreground">A simple, transparent lottery where your stake is never at risk</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <Panel key={t} className="text-left sm:p-6">
                <span className="bg-gold grid h-10 w-10 place-items-center rounded-full font-bold text-primary-foreground">{i + 1}</span>
                <h3 className="mt-4 font-bold">{t}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{d}</p>
              </Panel>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
