import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { adminHead } from "@/lib/admin-head";
import { adminFetch, toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, ListState } from "@/components/admin";
import { Button } from "@/components/ui/button";
import { Balls } from "@/components/lotto";
import { fmtCRO, fmtDate } from "@/lib/api";

const PAGE_SIZE = 100;
export const Route = createFileRoute("/admin/draws")({
  validateSearch: (search: Record<string, unknown>) => {
    const page = Number(search["page"] ?? 1);
    return { page: Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1 };
  },
  staticData: { sitemap: false }, head: () => adminHead("Draws"), component: Draws,
});

function Draws() {
  const { page } = Route.useSearch();
  const navigate = Route.useNavigate();
  const offset = (page - 1) * PAGE_SIZE;
  const q = useQuery({
    queryKey: ["admin", "draws", page],
    queryFn: () => adminFetch<{ draws: any[]; total: number }>("/api/admin/draws", {
      params: { limit: String(PAGE_SIZE), offset: String(offset) },
    }),
  });
  const rows = q.data?.draws ?? [];
  const total = q.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <>
      <AdminTitle title="Draw History" />
      <ListState q={q}>
        <AdminTable rows={rows} cols={[
          { header: "Draw #", cell: (r) => <Link to="/draws/$drawNumber" params={{ drawNumber: String(r.drawNumber) }} target="_blank" className="font-bold text-primary underline">#{r.drawNumber}</Link> },
          { header: "Prize pool", cell: (r) => fmtCRO(r.prizePool ?? 0) },
          { header: "Winning numbers", cell: (r) => <Balls size="sm" numbers={toNums(r.winningNumbersArray ?? r.winningNumbers)} /> },
          { header: "Executed at", cell: (r) => (r.executedAt ? fmtDate(r.executedAt) : r.status ?? "—") },
        ]} />
        <nav aria-label="Draw history pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {rows.length ? `${offset + 1}–${offset + rows.length} of ${total} draws` : `${total} draws`}
          </p>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="icon" title="Previous page" aria-label="Previous page" disabled={page <= 1 || q.isFetching}
              onClick={() => navigate({ search: { page: page - 1 } })}><ChevronLeft /></Button>
            <span className="text-sm">Page {page} of {pages}</span>
            <Button variant="outline" size="icon" title="Next page" aria-label="Next page" disabled={page >= pages || q.isFetching}
              onClick={() => navigate({ search: { page: page + 1 } })}><ChevronRight /></Button>
          </div>
        </nav>
      </ListState>
    </>
  );
}
