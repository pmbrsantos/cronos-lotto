import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminFetch, toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone, useAdminList } from "@/components/admin";
import { Balls } from "@/components/lotto";
import { fmtCRO, tierLabel } from "@/lib/api";

export const Route = createFileRoute("/admin/prizes")({ staticData: { sitemap: false }, head: () => adminHead("Prizes"), component: Prizes });

function Prizes() {
  const q = useAdminList("prizes", "/api/admin/prizes");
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
  return (
    <>
      <AdminTitle title="Prizes" actions={<Btn tone="danger" onClick={cancelExpired}><Trash2 className="h-4 w-4" /> Cancel Expired</Btn>} />
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Draw", cell: (r) => <b>{r.drawNumber ?? r.draw?.drawNumber ? `#${r.drawNumber ?? r.draw?.drawNumber}` : "—"}</b> },
          { header: "Tier", cell: (r) => <Badge tone="warn">{tierLabel(r.matchCount)} ({r.matchCount}/6)</Badge> },
          { header: "Amount", cell: (r) => fmtCRO(r.amount ?? 0) },
          { header: "Status", cell: (r) => r.status === "PAID" && r.transactionHash
            ? <a href={`https://www.mintscan.io/crypto-org/tx/${r.transactionHash}`} target="_blank" rel="noreferrer" title="View payment on Mintscan" className="underline"><Badge tone="ok">PAID</Badge></a>
            : <Badge tone={statusTone(r.status)}>{r.status}</Badge> },
          { header: "Wallet", cell: (r) => <span className="font-mono text-xs">{r.walletAddress ?? r.wallet?.address}</span> },
          { header: "Ticket", cell: (r) => <Balls size="sm" numbers={toNums(r.ticket?.numbersArray ?? r.ticket?.numbers ?? r.ticketNumbers)} /> },
          { header: "Expires", cell: (r) => fmtD(r.expiresAt) },
        ]} />
      </ListState>
    </>
  );
}
