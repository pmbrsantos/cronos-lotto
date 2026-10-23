import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { adminHead } from "@/lib/admin-head";
import { useQueryClient } from "@tanstack/react-query";
import { Ban, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD, statusTone, useAdminList } from "@/components/admin";
import { fmtCRO } from "@/lib/api";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DEFAULT_PARTICIPANT_FILTER, filterParticipants, participantStatus, type ParticipantFilter } from "@/lib/participant-status";

export const Route = createFileRoute("/admin/participants")({ staticData: { sitemap: false }, head: () => adminHead("Participants"), component: Participants });

function Participants() {
  const q = useAdminList("wallets", "/api/admin/wallets", { limit: "1000" });
  const [filter, setFilter] = useState<ParticipantFilter>(DEFAULT_PARTICIPANT_FILTER);
  const qc = useQueryClient();
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast.success(ok); qc.invalidateQueries({ queryKey: ["admin", "wallets"] }); } catch (e) { toast.error((e as Error).message); }
  };
  return (
    <>
      <AdminTitle title="Participants" actions={
        <Select value={filter} onValueChange={(value) => {
          if (value === "Active" || value === "Inactive" || value === "Banned" || value === "All") setFilter(value);
        }}>
          <SelectTrigger className="w-44" aria-label="Participant status filter"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Active">Active only</SelectItem>
            <SelectItem value="Inactive">Inactive only</SelectItem>
            <SelectItem value="Banned">Banned only</SelectItem>
            <SelectItem value="All">All participants</SelectItem>
          </SelectContent>
        </Select>
      } />
      <ListState q={q}>
        <AdminTable rows={filterParticipants(q.data ?? [], filter)} empty={`No ${filter === "All" ? "" : `${filter.toLowerCase()} `}participants.`} cols={[
          { header: "Address", cell: (r) => <span className="font-mono text-xs">{r.address}</span> },
          { header: "Stake", cell: (r) => fmtCRO(r.stakeAmount ?? r.stake ?? 0) },
          { header: "Status", cell: (r) => { const s = participantStatus(r); return <Badge tone={s === "Active" ? "ok" : statusTone(s)}>{s}</Badge>; } },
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
