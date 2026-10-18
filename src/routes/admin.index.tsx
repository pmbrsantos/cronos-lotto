import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Hash, Ticket, Trophy, Users, Dices } from "lucide-react";
import { adminFetch } from "@/lib/admin";
import { AdminTitle, ListState } from "@/components/admin";
import { StatCard } from "@/components/lotto";
import { fmtNum } from "@/lib/api";

export const Route = createFileRoute("/admin/")({ staticData: { sitemap: false }, head: () => adminHead("Overview"), component: Dashboard });

function Dashboard() {
  const q = useQuery({ queryKey: ["admin", "overview"], queryFn: () => adminFetch("/api/admin/site-settings/stats/overview") });
  const s = q.data?.stats ?? q.data ?? {};
  const n = (v: unknown) => (typeof v === "number" ? fmtNum(v) : (v as string) ?? "—");
  const next = s.nextDraw?.scheduledAt ?? s.nextDrawAt ?? s.nextDraw;
  return (
    <>
      <AdminTitle title="Dashboard" />
      <ListState q={q}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard icon={<Users className="h-5 w-5" />} value={n(s.participants ?? s.totalWallets ?? s.eligibleWallets)} label="Participants" />
          <StatCard icon={<Ticket className="h-5 w-5" />} value={n(s.activeTickets)} label="Active Tickets" />
          <StatCard icon={<Hash className="h-5 w-5" />} value={n(s.drawsCompleted ?? s.totalDraws)} label="Draws Completed" />
          <StatCard icon={<Dices className="h-5 w-5" />} value={s.latestDrawNumber ? `#${s.latestDrawNumber}` : "—"} label="Latest Draw" />
          <StatCard icon={<Trophy className="h-5 w-5" />} value={n(s.upcomingDraws ?? 0)} label="Upcoming Draws" />
          <StatCard icon={<Calendar className="h-5 w-5" />} value={typeof next === "string" ? new Date(next).toLocaleString() : "Not scheduled"} label="Next Draw" />
        </div>
      </ListState>
    </>
  );
}
