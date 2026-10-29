import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { adminHead } from "@/lib/admin-head";
import { adminFetch, toNums } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, fmtD } from "@/components/admin";
import { Balls } from "@/components/lotto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { fmtCRO } from "@/lib/api";
import { payoutPage, payoutPageSize } from "@/lib/payout-pagination";

export const Route = createFileRoute("/admin/tickets")({
  validateSearch: (s: Record<string, unknown>) => ({ page: payoutPage(s["page"]), limit: payoutPageSize(s["limit"]), search: typeof s["search"] === "string" ? s["search"] : "" }),
  staticData: { sitemap: false }, head: () => adminHead("Tickets"), component: Tickets,
});

function Tickets() {
  const { page, limit, search } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [text, setText] = useState(search);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => { if (text !== search) { setOpen(null); navigate({ search: { page: 1, limit, search: text } }); } }, 400);
    return () => clearTimeout(t);
  }, [text]);
  const offset = limit === "all" ? 0 : (page - 1) * limit;
  const q = useQuery({
    queryKey: ["admin", "ticket-wallets", page, limit, search],
    queryFn: () => adminFetch<{ wallets: any[]; total: number }>("/api/admin/tickets/wallets", { params: { limit: String(limit), offset: String(offset), search } }),
  });
  const rows = (q.data?.wallets ?? []).map((w) => ({ ...w, id: w.address }));
  const total = q.data?.total ?? 0;
  const pages = limit === "all" ? 1 : Math.max(1, Math.ceil(total / limit));
  const go = (p: number) => { setOpen(null); navigate({ search: { page: p, limit, search } }); };
  return (
    <>
      <AdminTitle title="Tickets" />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input aria-label="Search wallet address" placeholder="Search wallet address" value={text} onChange={(e) => setText(e.target.value)} className="max-w-sm" />
        <label htmlFor="tickets-limit" className="text-sm text-muted-foreground">Wallets per page</label>
        <Select value={String(limit)} onValueChange={(v) => { setOpen(null); navigate({ search: { page: 1, limit: payoutPageSize(v), search } }); }}>
          <SelectTrigger id="tickets-limit" className="w-28"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="50">50</SelectItem><SelectItem value="100">100</SelectItem><SelectItem value="all">All</SelectItem></SelectContent>
        </Select>
      </div>
      <ListState q={q}>
        <AdminTable rows={rows} empty="No wallets with active tickets." expandedRow={(r) => open === r.address ? <WalletTickets address={r.address} /> : null} cols={[
          { header: "Wallet", cell: (r) => <span className="break-all font-mono text-xs">{r.address}</span> },
          { header: "Active tickets", cell: (r) => <b>{r.ticketCount}</b> },
          { header: "Stake", cell: (r) => fmtCRO(r.stakeAmount ?? 0) },
          { header: "Newest ticket", cell: (r) => fmtD(r.newest) },
          { header: "", cell: (r) => <Btn onClick={() => setOpen(open === r.address ? null : r.address)}>{open === r.address ? "Hide" : "Details"}</Btn> },
        ]} />
        <nav aria-label="Tickets pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">{rows.length ? `${offset + 1}–${offset + rows.length} of ${total} wallets` : `${total} wallets`}</p>
          <div className="flex items-center gap-3">
            <Button variant="outline" disabled={limit === "all" || page <= 1 || q.isFetching} onClick={() => go(page - 1)}><ChevronLeft />Previous</Button>
            <span className="text-sm">Page {limit === "all" ? 1 : page} of {pages}</span>
            <Button variant="outline" disabled={limit === "all" || page >= pages || q.isFetching} onClick={() => go(page + 1)}>Next<ChevronRight /></Button>
          </div>
        </nav>
      </ListState>
    </>
  );
}

function WalletTickets({ address }: { address: string }) {
  const q = useQuery({ queryKey: ["admin", "wallet-tickets", address], queryFn: () => adminFetch(`/api/admin/tickets/wallet/${address}`).then((r) => r.tickets as any[]) });
  return (
    <ListState q={q}>
      <AdminTable rows={q.data ?? []} cols={[
        { header: "Numbers", cell: (r) => <Balls size="sm" numbers={toNums(r.numbers)} /> },
        { header: "Type", cell: (r) => <Badge tone="info">{r.type}</Badge> },
        { header: "Created", cell: (r) => fmtD(r.createdAt) },
      ]} />
    </ListState>
  );
}
