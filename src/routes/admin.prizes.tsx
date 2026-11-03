import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminFetch, toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone } from "@/components/admin";
import { AdminPager } from "@/components/admin-pager";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Balls } from "@/components/lotto";
import { fmtCRO, tierLabel } from "@/lib/api";
import { payoutPage, payoutPageSize } from "@/lib/payout-pagination";

export const Route = createFileRoute("/admin/prizes")({
  validateSearch: (s: Record<string, unknown>) => ({
    page: payoutPage(s["page"]),
    limit: payoutPageSize(s["limit"]),
    wallet: typeof s["wallet"] === "string" ? s["wallet"] : "",
  }),
  staticData: { sitemap: false }, head: () => adminHead("Prizes"), component: Prizes,
});

function Prizes() {
  const { page, limit, wallet } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(wallet);
  useEffect(() => {
    const t = setTimeout(() => { if (text.trim() !== wallet) navigate({ search: { page: 1, limit, wallet: text.trim() } }); }, 400);
    return () => clearTimeout(t);
  }, [text, wallet, limit, navigate]);
  const offset = limit === "all" ? 0 : (page - 1) * limit;
  const q = useQuery({
    queryKey: ["admin", "prizes", page, limit, wallet],
    queryFn: () => adminFetch<{ prizes: any[]; total: number }>("/api/admin/prizes", {
      params: { limit: String(limit), offset: String(offset), ...(wallet ? { wallet } : {}) },
    }),
  });
  const qc = useQueryClient();
  const cancelExpired = async () => {
    try {
      const p = await adminFetch("/api/admin/prizes/expired/preview");
      const count = p.count ?? p.total ?? (Array.isArray(p.prizes) ? p.prizes.length : "the");
      if (!confirm(`Cancel ${count} expired prize(s)? This can't be undone.`)) return;
      await adminFetch("/api/admin/prizes/cancel-expired", { method: "POST" });
      toast.success("Expired prizes cancelled");
      qc.invalidateQueries({ queryKey: ["admin", "prizes"] });
    } catch (e) { toast.error((e as Error).message); }
  };
  const rows = q.data?.prizes ?? [];
  const total = q.data?.total ?? 0;
  return (
    <>
      <AdminTitle title="Prizes" actions={<Btn tone="danger" onClick={cancelExpired}><Trash2 className="h-4 w-4" /> Cancel Expired</Btn>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input className="max-w-md font-mono" placeholder="Filter by wallet address" aria-label="Filter by wallet address" value={text} onChange={(e) => setText(e.target.value)} />
        <label htmlFor="prizes-limit" className="text-sm text-muted-foreground">Prizes per page</label>
        <Select value={String(limit)} onValueChange={(v) => navigate({ search: { page: 1, limit: payoutPageSize(v), wallet } })}>
          <SelectTrigger id="prizes-limit" className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem><SelectItem value="all">All</SelectItem></SelectContent>
        </Select>
      </div>
      <ListState q={q}>
        <AdminTable rows={rows} cols={[
          { header: "Draw", cell: (r) => <b>{r.drawNumber ? `#${r.drawNumber}` : "—"}</b> },
          { header: "Tier", cell: (r) => <Badge tone="warn">{tierLabel(r.matchCount)} ({r.matchCount}/6)</Badge> },
          { header: "Amount", cell: (r) => fmtCRO(r.amount ?? 0) },
          { header: "Status", cell: (r) => r.status === "PAID" && r.transactionHash
            ? <a href={`https://www.mintscan.io/crypto-org/tx/${r.transactionHash}`} target="_blank" rel="noreferrer" title="View payment on Mintscan" className="underline"><Badge tone="ok">PAID</Badge></a>
            : <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Wallet", cell: (r) => <span className="font-mono text-xs">{r.walletAddress}</span> },
          { header: "Ticket", cell: (r) => <Balls size="sm" numbers={toNums(r.ticketNumbers)} /> },
          { header: "Expires", cell: (r) => fmtD(r.expiresAt) },
        ]} />
        <AdminPager label="prizes" page={limit === "all" ? 1 : page} pageSize={limit === "all" ? Math.max(1, total) : limit} shown={rows.length} total={total} busy={q.isFetching}
          onPage={(p) => navigate({ search: { page: p, limit, wallet } })} />
      </ListState>
    </>
  );
}
