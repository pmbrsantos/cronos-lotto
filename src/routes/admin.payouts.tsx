import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Send } from "lucide-react";
import { toast } from "sonner";
import { adminHead } from "@/lib/admin-head";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, statusTone, useAdminList } from "@/components/admin";

export const Route = createFileRoute("/admin/payouts")({ staticData: { sitemap: false }, head: () => adminHead("Payouts"), component: Payouts });

const tx = (h?: string | null) => h ? <a className="font-mono text-xs text-primary underline" target="_blank" rel="noreferrer" href={`https://www.mintscan.io/crypto-org/tx/${h}`}>{h.slice(0, 10)}…</a> : "—";
const when = (v?: string) => v ? new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

function Payouts() {
  const q = useAdminList("payouts", "/api/admin/payouts");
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
      <p className="mb-4 text-sm text-muted-foreground">Automatic payouts run every 4 hours when switched on in Settings. Each run pays up to 50 claimed prizes in one transaction.</p>
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} empty="No payout runs yet." cols={[
          { header: "Started", cell: (r) => when(r.started_at) },
          { header: "Trigger", cell: (r) => r.trigger },
          { header: "Status", cell: (r) => <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Prizes", cell: (r) => r.prize_count },
          { header: "Total CRO", cell: (r) => Number(r.total_amount).toFixed(2) },
          { header: "Fee", cell: (r) => r.fee_basecro != null && r.prize_count ? `${(r.fee_basecro / 1e8).toFixed(5)} CRO` : "—" },
          { header: "TX", cell: (r) => tx(r.tx_hash) },
          { header: "Error", cell: (r) => <span className="text-xs text-destructive">{r.error ?? ""}</span> },
          { header: "", cell: (r) => r.prize_count ? <Btn onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Hide" : "Details"}</Btn> : null },
        ]} />
      </ListState>
      {open && <RunItems id={open} />}
    </>
  );
}

function RunItems({ id }: { id: string }) {
  const q = useQuery({ queryKey: ["admin", "payout-items", id], queryFn: () => adminFetch(`/api/admin/payouts/${id}`).then((r) => r.items) });
  return (
    <div className="mt-6">
      <h2 className="mb-3 text-lg font-semibold">Prizes in this run</h2>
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
