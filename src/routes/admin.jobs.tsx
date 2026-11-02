import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Dices, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone } from "@/components/admin";
import { AdminPager } from "@/components/admin-pager";

const PAGE_SIZE = 50;
export const Route = createFileRoute("/admin/jobs")({
  validateSearch: (s: Record<string, unknown>) => {
    const page = Number(s["page"] ?? 1);
    return { page: Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1 };
  },
  staticData: { sitemap: false }, head: () => adminHead("Jobs"), component: Jobs,
});

const NAMES: Record<string, string> = { WALLET_STAKE: "Stake sync", DRAW: "Draw", CANCEL_EXPIRED: "Expire prizes" };

function Jobs() {
  const { page } = Route.useSearch();
  const navigate = Route.useNavigate();
  const q = useQuery({
    queryKey: ["admin", "jobs", page],
    queryFn: () => adminFetch<{ jobs: any[]; total: number }>("/api/admin/jobs", {
      params: { limit: String(PAGE_SIZE), offset: String((page - 1) * PAGE_SIZE) },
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
  return (
    <>
      <AdminTitle title="Jobs" actions={<>
        <Btn disabled={!!busy} onClick={() => run("sync")}><RefreshCw className="h-4 w-4" /> {busy === "sync" ? "Syncing…" : "Sync stakes now"}</Btn>
        <Btn tone="danger" disabled={!!busy} onClick={() => run("draw")}><Dices className="h-4 w-4" /> {busy === "draw" ? "Drawing…" : "Run draw now"}</Btn>
      </>} />
      <p className="mb-4 text-sm text-muted-foreground">Stakes sync every day at 03:00 UTC. The draw runs every Thursday at 9PM UTC.</p>
      <ListState q={q}>
        <AdminTable rows={rows} cols={[
          { header: "Job", cell: (r) => NAMES[r.type] ?? r.type },
          { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Started", cell: (r) => fmtD(r.started_at) },
          { header: "Result", cell: (r) => <span className="text-xs">{r.error ?? (r.metadata ? JSON.stringify(r.metadata) : "—")}</span> },
        ]} />
        <AdminPager label="jobs" page={page} pageSize={PAGE_SIZE} shown={rows.length} total={q.data?.total ?? 0} busy={q.isFetching}
          onPage={(p) => navigate({ search: { page: p } })} />
      </ListState>
    </>
  );
}
