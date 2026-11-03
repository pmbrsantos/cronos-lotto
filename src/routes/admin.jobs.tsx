import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Dices, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone } from "@/components/admin";
import { AdminPager } from "@/components/admin-pager";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { payoutPage, payoutPageSize } from "@/lib/payout-pagination";

export const Route = createFileRoute("/admin/jobs")({
  validateSearch: (s: Record<string, unknown>) => ({
    page: payoutPage(s["page"]),
    limit: payoutPageSize(s["limit"]),
  }),
  staticData: { sitemap: false }, head: () => adminHead("Jobs"), component: Jobs,
});

const NAMES: Record<string, string> = { WALLET_STAKE: "Stake sync", DRAW: "Draw", CANCEL_EXPIRED: "Expire prizes" };

function Jobs() {
  const { page, limit } = Route.useSearch();
  const navigate = Route.useNavigate();
  const offset = limit === "all" ? 0 : (page - 1) * limit;
  const q = useQuery({
    queryKey: ["admin", "jobs", page, limit],
    queryFn: () => adminFetch<{ jobs: any[]; total: number }>("/api/admin/jobs", {
      params: { limit: String(limit), offset: String(offset) },
    }),
  });
  const qc = useQueryClient();
  const [busy, setBusy] = useState<string | null>(null);
  async function run(name: "sync" | "draw") {
    if (name === "draw" && !confirm("Run a draw now? This creates real prizes from the current jackpot.")) return;
    setBusy(name);
    try { await adminFetch(`/api/admin/jobs/${name}`, { method: "POST" }); toast.success("Done"); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(null); qc.invalidateQueries({ queryKey: ["admin"] }); }
  }
  const rows = q.data?.jobs ?? [];
  const total = q.data?.total ?? 0;
  return (
    <>
      <AdminTitle title="Jobs" actions={<>
        <Btn disabled={!!busy} onClick={() => run("sync")}><RefreshCw className="h-4 w-4" /> {busy === "sync" ? "Syncing…" : "Sync stakes now"}</Btn>
        <Btn tone="danger" disabled={!!busy} onClick={() => run("draw")}><Dices className="h-4 w-4" /> {busy === "draw" ? "Drawing…" : "Run draw now"}</Btn>
      </>} />
      <p className="mb-4 text-sm text-muted-foreground">Stakes sync every day at 03:00 UTC. The draw runs every Thursday at 9PM UTC.</p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label htmlFor="jobs-limit" className="text-sm text-muted-foreground">Jobs per page</label>
        <Select value={String(limit)} onValueChange={(v) => navigate({ search: { page: 1, limit: payoutPageSize(v) } })}>
          <SelectTrigger id="jobs-limit" className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem><SelectItem value="all">All</SelectItem></SelectContent>
        </Select>
      </div>
      <ListState q={q}>
        <AdminTable rows={rows} cols={[
          { header: "Job", cell: (r) => NAMES[r.type] ?? r.type },
          { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Started", cell: (r) => fmtD(r.started_at) },
          { header: "Result", cell: (r) => <span className="text-xs">{r.error ?? (r.metadata ? JSON.stringify(r.metadata) : "—")}</span> },
        ]} />
        <AdminPager label="jobs" page={limit === "all" ? 1 : page} pageSize={limit === "all" ? Math.max(1, total) : limit} shown={rows.length} total={total} busy={q.isFetching}
          onPage={(p) => navigate({ search: { page: p, limit } })} />
      </ListState>
    </>
  );
}
