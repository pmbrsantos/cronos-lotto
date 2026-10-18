import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone, useAdminList } from "@/components/admin";
import { fmtCRO } from "@/lib/api";

export const Route = createFileRoute("/admin/participants")({ staticData: { sitemap: false }, head: () => adminHead("Participants"), component: Participants });

function Participants() {
  const q = useAdminList("wallets", "/api/admin/wallets", { limit: "200" });
  const qc = useQueryClient();
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ["admin", "wallets"] }); } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <>
      <AdminTitle title="Participants" />
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Address", cell: (r) => <span className="font-mono text-xs">{r.address}</span> },
          { header: "Stake", cell: (r) => fmtCRO(r.stakeAmount ?? r.stake ?? 0) },
          { header: "Status", cell: (r) => { const s = r.isBanned ? "Banned" : r.status ?? "Active"; return <Badge tone={statusTone(s)}>{s}</Badge>; } },
          { header: "Last sync", cell: (r) => fmtD(r.lastSyncAt ?? r.lastSync ?? r.updatedAt) },
          { header: "Actions", cell: (r) => (
            <div className="flex gap-2">
              <Btn title="Sync stake" onClick={() => act(() => adminFetch(`/api/admin/wallets/${r.id}/sync`, { method: "POST" }), "Synced")}><RefreshCw className="h-4 w-4" /></Btn>
              <Btn tone="danger" title="Ban" onClick={() => { const reason = prompt(`Ban ${r.address}? Reason:`); if (reason) act(() => adminFetch(`/api/admin/wallets/${r.id}/ban`, { method: "POST", body: { reason } }), "Banned"); }}><Ban className="h-4 w-4" /></Btn>
            </div>
          ) },
        ]} />
      </ListState>
    </>
  );
}
