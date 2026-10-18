import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, ListState, fmtD, statusTone, useAdminList } from "@/components/admin";
import { Balls } from "@/components/lotto";

export const Route = createFileRoute("/admin/tickets")({ staticData: { sitemap: false }, head: () => adminHead("Tickets"), component: Tickets });

function Tickets() {
  const q = useAdminList("tickets", "/api/admin/tickets", { limit: "100" });
  return (
    <>
      <AdminTitle title="Tickets" />
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Numbers", cell: (r) => <Balls size="sm" numbers={toNums(r.numbersArray ?? r.numbers)} /> },
          { header: "Wallet", cell: (r) => <span className="font-mono text-xs">{r.wallet?.address ?? r.walletAddress ?? r.walletId}</span> },
          { header: "Status", cell: (r) => <Badge tone={statusTone(r.status ?? (r.isActive ? "Active" : "Inactive"))}>{r.status ?? (r.isActive ? "Active" : "Inactive")}</Badge> },
          { header: "Type", cell: (r) => <Badge tone="info">{r.type ?? (r.isAuto ? "Auto" : "Manual")}</Badge> },
          { header: "Created", cell: (r) => fmtD(r.createdAt) },
        ]} />
      </ListState>
    </>
  );
}
