import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";
import { Loading, PageHeader, Panel } from "@/components/lotto";
import { API_BASE, fmtCRO, fmtDate, tierLabel, type Prize } from "@/lib/api";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/prizes")({
  head: () => ({
    meta: [
      { title: "My Prizes — CRO Lotto" },
      { name: "description", content: "Check the CRO Lotto prizes won by your Cronos wallet address." },
      { property: "og:title", content: "My Prizes — CRO Lotto" },
      { property: "og:description", content: "Look up prizes for any Cronos wallet." },
    ],
  }),
  component: Prizes,
});

const KEY = "crolotto:address";

function Prizes() {
  const [input, setInput] = useState("");
  const [addr, setAddr] = useState("");
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved) { setInput(saved); setAddr(saved); }
  }, []);

  const q = useQuery({
    queryKey: ["walletPrizes", addr],
    enabled: /^cro1[0-9a-z]{38}$/.test(addr),
    queryFn: async () => {
      const r = await fetch(`${API_BASE}/prizes/wallet/${addr}`);
      if (!r.ok) throw new Error("Lookup failed");
      const j = await r.json();
      return (j.prizes ?? []) as Prize[];
    },
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const a = input.trim().toLowerCase();
    setAddr(a);
    localStorage.setItem(KEY, a);
  };
  const valid = /^cro1[0-9a-z]{38}$/.test(addr);
  const total = q.data?.reduce((s, p) => s + Number(p.amount), 0) ?? 0;

  return (
    <>
      <PageHeader title="My Prizes" subtitle="Enter your Cronos wallet address to see your winnings" />
      <div className="mx-auto max-w-3xl space-y-6 px-4 pb-16">
        <form onSubmit={submit} className="flex gap-2">
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="cro1…"
            className="min-w-0 flex-1 rounded-xl border bg-card px-4 py-3 font-mono text-sm outline-none focus:border-primary" />
          <button className="bg-gold inline-flex items-center gap-2 rounded-xl px-5 font-semibold text-primary-foreground"><Search className="h-4 w-4" /><span className="hidden sm:inline">Check</span></button>
        </form>
        {addr && !valid && <p className="text-sm text-destructive">That doesn't look like a Cronos address (it should start with cro1).</p>}
        {valid && (q.isLoading ? <Loading /> : q.isError ? <p className="text-center text-muted-foreground">Couldn't load prizes right now. Please try again.</p> : (
          <Panel>
            <div className="flex items-end justify-between">
              <div><div className="text-sm text-muted-foreground">Total won</div><div className="text-gold text-3xl font-bold">{fmtCRO(total)}</div></div>
              <div className="text-sm text-muted-foreground">{q.data?.length ?? 0} prizes</div>
            </div>
            <div className="mt-6 space-y-2">
              {q.data?.length === 0 && <p className="text-muted-foreground">No prizes yet — good luck in the next draw!</p>}
              {q.data?.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border bg-secondary px-4 py-3">
                  <div><div className="text-sm font-medium">{tierLabel(p.matchCount)}</div><div className="text-xs text-muted-foreground">{fmtDate(p.createdAt)}</div></div>
                  <div className="text-right">
                    <div className="font-semibold text-primary">{fmtCRO(p.amount)}</div>
                    <div className={cn("text-[10px] font-bold tracking-wider", p.status === "CLAIMED" ? "text-success" : "text-muted-foreground")}>{p.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        ))}
      </div>
    </>
  );
}
