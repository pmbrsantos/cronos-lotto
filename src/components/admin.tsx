import { useQuery } from "@tanstack/react-query";
import { Fragment, type ReactNode } from "react";
import { adminFetch, pickList } from "@/lib/admin";
import { Loading } from "@/components/lotto";
import { Button } from "@/components/ui/button";

export function AdminTitle({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-bold">{title}</h1>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </div>
  );
}

export function Badge({ children, tone = "ok" }: { children: ReactNode; tone?: "ok" | "warn" | "bad" | "info" }) {
  const c = { ok: "bg-primary/10 text-primary", warn: "bg-accent text-accent-foreground", bad: "bg-destructive/15 text-destructive", info: "bg-secondary text-secondary-foreground" }[tone];
  return <span className={`inline-block rounded-md px-2 py-0.5 text-xs font-semibold ${c}`}>{children}</span>;
}

export const statusTone = (s: string) => {
  const v = String(s ?? "").toLowerCase();
  if (/(active|running|paid|ok)/.test(v)) return "ok" as const;
  if (/(pending|claimed|starting)/.test(v)) return "warn" as const;
  if (/(ban|cancel|fatal|stopped|expired|inactive)/.test(v)) return "bad" as const;
  return "info" as const;
};

export type Col = { header: string; cell: (row: any) => ReactNode; className?: string };

export function AdminTable({ rows, cols, empty = "Nothing here yet.", expandedRow }: { rows: any[]; cols: Col[]; empty?: string; expandedRow?: (row: any) => ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
            {cols.map((c) => <th key={c.header} className="px-4 py-3 font-semibold">{c.header}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={cols.length} className="px-4 py-10 text-center text-muted-foreground">{empty}</td></tr>}
          {rows.map((r, i) => {
            const expanded = expandedRow?.(r);
            return <Fragment key={r.id ?? i}>
            <tr className="border-b last:border-0">
              {cols.map((c) => <td key={c.header} className={`px-4 py-3 ${c.className ?? ""}`}>{c.cell(r)}</td>)}
            </tr>
            {expanded && <tr className="border-b bg-secondary/40"><td colSpan={cols.length} className="px-4 py-4">{expanded}</td></tr>}
            </Fragment>;
          })}
        </tbody>
      </table>
    </div>
  );
}

export function useAdminList(key: string, path: string, params?: Record<string, string>) {
  return useQuery({ queryKey: ["admin", key, params], queryFn: () => adminFetch(path, { params }).then(pickList) });
}

export function ListState({ q, children }: { q: { isLoading: boolean; error: unknown }; children: ReactNode }) {
  if (q.isLoading) return <Loading />;
  if (q.error) return <p className="rounded-lg border border-destructive/40 p-4 text-sm text-destructive">{(q.error as Error).message}</p>;
  return <>{children}</>;
}

export function Btn({ children, onClick, tone = "default", disabled, title }: { children: ReactNode; onClick?: () => void; tone?: "default" | "gold" | "danger"; disabled?: boolean; title?: string }) {
  const c = { default: "border bg-secondary text-secondary-foreground", gold: "bg-gold text-primary-foreground", danger: "border border-destructive/40 text-destructive" }[tone];
  return <button title={title} disabled={disabled} onClick={onClick} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-50 ${c}`}>{children}</button>;
}

export const fmtD = (v?: string) => (v ? new Date(v).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }) : "—");
