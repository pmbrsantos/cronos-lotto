import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, ListState, useAdminList } from "@/components/admin";
import { Balls } from "@/components/lotto";
import { fmtCRO, fmtDate } from "@/lib/api";

export const Route = createFileRoute("/admin/draws")({ staticData: { sitemap: false }, head: () => adminHead("Draws"), component: Draws });

function Draws() {
  const q = useAdminList("draws", "/api/admin/draws", { limit: "100" });
  return (
    <>
      <AdminTitle title="Draw History" />
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Draw #", cell: (r) => <b>#{r.drawNumber}</b> },
          { header: "Prize pool", cell: (r) => fmtCRO(r.prizePool ?? 0) },
          { header: "Winning numbers", cell: (r) => <Balls size="sm" numbers={toNums(r.winningNumbersArray ?? r.winningNumbers)} /> },
          { header: "Executed at", cell: (r) => (r.executedAt ? fmtDate(r.executedAt) : r.status ?? "—") },
        ]} />
      </ListState>
    </>
  );
}
