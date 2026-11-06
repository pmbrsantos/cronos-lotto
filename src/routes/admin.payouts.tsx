import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Send } from "lucide-react";
import { toast } from "sonner";
import { adminHead } from "@/lib/admin-head";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, PayoutWalletCard, statusTone, type PayoutBotInfo } from "@/components/admin";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { payoutPage, payoutPageSize } from "@/lib/payout-pagination";

export const Route = createFileRoute("/admin/payouts")({
  validateSearch: (search: Record<string, unknown>) => ({ page: payoutPage(search["page"]), limit: payoutPageSize(search["limit"]) }),
  staticData: { sitemap: false }, head: () => adminHead("Payouts"), component: Payouts,
});

const tx = (h?: string | null) => h ? <a className="font-mono text-xs text-primary underline" target="_blank" rel="noreferrer" href={`https://www.mintscan.io/crypto-org/tx/${h}`}>{h.slice(0, 10)}…</a> : "—";
const when = (v?: string) => v ? new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

function Payouts() {
  const { page, limit } = Route.useSearch();
  const navigate = Route.useNavigate();
  const offset = limit === "all" ? 0 : (page - 1) * limit;
  const q = useQuery({ queryKey: ["admin", "payouts", page, limit], queryFn: () => adminFetch<{ runs: any[]; total: number }>("/api/admin/payouts", { params: { limit: String(limit), offset: String(offset) } }) });
  const settings = useQuery({ queryKey: ["admin", "site-settings"], queryFn: () => adminFetch("/api/admin/site-settings") });
  const bot = ((settings.data?.settings ?? settings.data ?? {}) as Record<string, unknown>)["payoutBot"] as PayoutBotInfo | undefined;
  const rows = q.data?.runs ?? [];
  const total = q.data?.total ?? 0;
  const pages = limit === "all" ? 1 : Math.max(1, Math.ceil(total / limit));
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  async function run() {
    if (!confirm("Pay all claimed prizes now? This sends real CRO from the payout wallet.")) return;
    setBusy(true);
    try { const r = await adminFetch("/api/admin/payouts/run", { method: "POST" }); toast.success(`Run finished: ${r.status ?? r.skipped}`); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); qc.invalidateQueries({ queryKey: ["admin"] }); }
  }
  return (
    <>
      <AdminTitle title="Payouts" actions={<Btn tone="gold" disabled={busy} onClick={run}><Send className="h-4 w-4" /> {busy ? "Paying…" : "Run payout now"}</Btn>} />
      <PayoutWalletCard bot={bot} />
      <p className="mb-4 text-sm text-muted-foreground">Automatic payouts run every 4 hours when switched on in Settings. Each run pays up to 50 claimed prizes in one transaction, within the per-run and daily CRO limits set in Settings. If CRO leaves the wallet without a logged run, the bot stops and switches automatic payouts off.</p>
      <div className="mb-4 flex items-center gap-3">
        <label htmlFor="payout-limit" className="text-sm text-muted-foreground">Runs per page</label>
        <Select value={String(limit)} onValueChange={(value) => { setOpen(null); navigate({ search: { page: 1, limit: payoutPageSize(value) } }); }}>
          <SelectTrigger id="payout-limit" className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem><SelectItem value="all">All</SelectItem></SelectContent>
        </Select>
      </div>
      <ListState q={q}>
        <AdminTable rows={rows} empty="No payout runs yet." expandedRow={(r) => open === r.id ? <RunItems id={r.id} /> : null} cols={[
          { header: "Started", cell: (r) => when(r.started_at) },
          { header: "Trigger", cell: (r) => r.trigger },
          { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Prizes", cell: (r) => r.prize_count },
          { header: "Total CRO", cell: (r) => Number(r.total_amount).toFixed(2) },
          { header: "Fee", cell: (r) => r.fee_basecro != null && r.prize_count ? `${(r.fee_basecro / 1e8).toFixed(5)} CRO` : "—" },
          { header: "TX", cell: (r) => r.tx_count > 1 ? <button type="button" className="text-xs text-primary underline" onClick={() => setOpen(r.id)}>{r.tx_count} TXs — see Details</button> : tx(r.tx_hash) },
          { header: "Error", cell: (r) => <span className="text-xs text-destructive">{r.error ?? ""}</span> },
          { header: "", cell: (r) => r.prize_count ? <Btn onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Hide" : "Details"}</Btn> : null },
        ]} />
        <nav aria-label="Payout history pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">{rows.length ? `${offset + 1}–${offset + rows.length} of ${total} runs` : `${total} runs`}</p>
          <div className="flex items-center gap-3">
            <Button variant="outline" title="Previous page" disabled={limit === "all" || page <= 1 || q.isFetching} onClick={() => { setOpen(null); navigate({ search: { page: page - 1, limit } }); }}><ChevronLeft />Previous</Button>
            <span className="text-sm">Page {limit === "all" ? 1 : page} of {pages}</span>
            <Button variant="outline" title="Next page" disabled={limit === "all" || page >= pages || q.isFetching} onClick={() => { setOpen(null); navigate({ search: { page: page + 1, limit } }); }}>Next<ChevronRight /></Button>
          </div>
        </nav>
      </ListState>
    </>
  );
}

function RunItems({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["admin", "payout-items", id], queryFn: () => adminFetch(`/api/admin/payouts/${id}`).then((r) => r.items) });
  const wallets = Object.values((q.data ?? []).reduce((m: Record<string, any>, r: any) => {
    const w = (m[r.address] ??= { address: r.address, count: 0, total: 0, tx_hash: r.tx_hash, status: r.status });
    w.count++; w.total += Number(r.amount); return m;
  }, {}));
  return (
    <div>
      <h2 className="mb-3 text-lg font-semibold">Payments by wallet</h2>
      <ListState q={q}>
        <AdminTable rows={wallets} cols={[
          { header: "Address", cell: (r: any) => <span className="break-all font-mono text-xs">{r.address}</span> },
          { header: "Prizes", cell: (r: any) => r.count },
          { header: "Total", cell: (r: any) => `${r.total.toFixed(2)} CRO` },
          { header: "TX", cell: (r: any) => tx(r.tx_hash) },
          { header: "Status", cell: (r: any) => r.status ? <Badge tone={statusTone(r.status)}>{r.status}</Badge> : "—" },
        ]} />
      </ListState>
      <h2 className="mb-3 mt-6 text-lg font-semibold">Prizes in this run</h2>
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Address", cell: (r) => <span className="break-all font-mono text-xs">{r.address}</span> },
          { header: "Draw", cell: (r) => r.draw_number ? `#${r.draw_number}` : "—" },
          { header: "Matches", cell: (r) => r.match_count },
          { header: "Amount", cell: (r) => `${Number(r.amount).toFixed(2)} CRO` },
        ]} />
      </ListState>
    </div>
  );
}
