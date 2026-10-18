import { createFileRoute } from "@tanstack/react-router";
import { adminHead } from "@/lib/admin-head";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { X } from "lucide-react";
import { Area, AreaChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState } from "@/components/admin";
import { Loading } from "@/components/lotto";
import { fmtCRO } from "@/lib/api";

export const Route = createFileRoute("/admin/statistics")({ staticData: { sitemap: false }, head: () => adminHead("Visitor Statistics"), component: Statistics });

const PERIODS = [["daily", "Daily (30 days)"], ["monthly", "Monthly (12 months)"], ["yearly", "Yearly"]] as const;
const COLORS = [1, 2, 3, 4, 5, 6].map((i) => `var(--chart-${i})`);
const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (c?: string | null) => { if (!c || c === "Unknown" || c === "XX") return "Unknown"; try { return regionNames?.of(c) ?? c; } catch { return c; } };
const fmtDT = (v?: string) => (v ? new Date(v).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—");
const device = (r: any) => (r.platform === "Browser" ? r.browser || "Browser" : r.platform);
const tooltipStyle = { background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)" };

function Statistics() {
  const [period, setPeriod] = useState<string>("daily");
  const [selected, setSelected] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["admin", "stats", period], queryFn: () => adminFetch(`/api/admin/stats/visitors`, { params: { period } }) });
  const d: any = q.data ?? {};
  const pie = (d.countries ?? []).slice(0, 8).map((c: any) => ({ ...c, name: countryName(c.name) }));
  const rest = (d.countries ?? []).slice(8).reduce((t: number, c: any) => t + c.value, 0);
  if (rest) pie.push({ name: "Other", value: rest });

  return (
    <>
      <AdminTitle title="Statistics" actions={PERIODS.map(([k, l]) => <Btn key={k} tone={period === k ? "gold" : "default"} onClick={() => setPeriod(k)}>{l}</Btn>)} />
      <ListState q={q}>
        <div className="mb-6 grid gap-3 sm:grid-cols-3">
          <Stat label="Unique visitors" value={d.totals?.visitors} />
          <Stat label="Unique addresses" value={d.totals?.addresses} />
          <Stat label="Total visits" value={d.totals?.visits} />
        </div>

        <div className="mb-6 rounded-xl border bg-card p-4">
          <h2 className="mb-3 font-semibold">Evolution over time</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={d.series ?? []}>
                <CartesianGrid stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" stroke="var(--muted-foreground)" fontSize={12} />
                <YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
                <Area type="monotone" dataKey="visitors" name="Visitors" stroke={COLORS[0]} fill={COLORS[0]} fillOpacity={0.2} />
                <Area type="monotone" dataKey="addresses" name="Addresses" stroke={COLORS[1]} fill={COLORS[1]} fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <PieCard title="Visitors by country" data={pie} />
          <PieCard title="Browser / app" data={d.platforms ?? []} />
        </div>

        <h2 className="mb-3 font-semibold">Addresses</h2>
        <AdminTable rows={d.addresses ?? []} empty="No wallet has connected in this period yet." cols={[
          { header: "Address", cell: (r) => <span className="font-mono text-xs">{r.address}</span> },
          { header: "Last connection", cell: (r) => fmtDT(r.lastSeen) },
          { header: "Country", cell: (r) => countryName(r.country) },
          { header: "Device", cell: (r) => <Badge tone="info">{device(r)}</Badge> },
          { header: "", cell: (r) => <Btn onClick={() => setSelected(r.address)}>Details</Btn> },
        ]} />
      </ListState>
      {selected && <Details address={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 text-2xl font-bold">{(value ?? 0).toLocaleString("en-US")}</div>
    </div>
  );
}

function PieCard({ title, data }: { title: string; data: { name: string; value: number }[] }) {
  const total = data.reduce((t, x) => t + x.value, 0);
  return (
    <div className="rounded-xl border bg-card p-4">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {total === 0 ? <p className="py-16 text-center text-sm text-muted-foreground">No visits yet.</p> : (
        <div className="h-72">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" outerRadius="75%" stroke="var(--card)"
                label={({ percent }) => `${Math.round((percent ?? 0) * 100)}%`}>
                {data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${v} (${Math.round((v / total) * 100)}%)`} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

function Details({ address, onClose }: { address: string; onClose: () => void }) {
  const q = useQuery({ queryKey: ["admin", "stats-address", address], queryFn: () => adminFetch(`/api/admin/stats/address/${address}`) });
  const d: any = q.data;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-background/80 p-4 backdrop-blur" onClick={onClose}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border bg-card p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0"><h2 className="font-semibold">Address details</h2><div className="break-all font-mono text-xs text-muted-foreground">{address}</div></div>
          <button aria-label="Close" onClick={onClose} className="rounded-md p-1 text-muted-foreground"><X className="h-5 w-5" /></button>
        </div>
        {!d ? <Loading /> : (
          <>
            <div className="mb-5 grid gap-3 sm:grid-cols-3">
              <Info label="Stake" value={fmtCRO(d.wallet?.stakeAmount ?? 0)} />
              <Info label="Active tickets" value={String(d.activeTickets)} />
              <Info label="Status" value={d.wallet ? (d.wallet.isBanned ? "Banned" : "Active") : "Not registered"} />
              <Info label="Total won" value={fmtCRO(d.prizeStats.totalWon)} />
              <Info label="Claimed" value={fmtCRO(d.prizeStats.totalClaimed)} />
              <Info label="Pending" value={`${d.prizeStats.pendingCount} · ${fmtCRO(d.prizeStats.pendingAmount)}`} />
            </div>
            <h3 className="mb-2 text-sm font-semibold">Connections (latest 50)</h3>
            <AdminTable rows={d.visits} cols={[
              { header: "Date / time", cell: (r) => fmtDT(r.created_at) },
              { header: "IP address", cell: (r) => <span className="font-mono text-xs">{r.ip ?? "—"}</span> },
              { header: "Country", cell: (r) => countryName(r.country) },
              { header: "Device", cell: (r) => <span title={r.user_agent}>{device(r)}</span> },
            ]} />
          </>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="font-semibold">{value}</div></div>;
}
