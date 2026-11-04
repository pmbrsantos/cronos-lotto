import { Link } from "@tanstack/react-router";
import { Calendar, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { fmtCRO, fmtDate, type Draw } from "@/lib/api";
import { cn } from "@/lib/utils";

export function Balls({ numbers, size = "md" }: { numbers: number[]; size?: "sm" | "md" | "lg" }) {
  const s = { sm: "h-8 w-8 text-xs", md: "h-11 w-11 text-base sm:h-14 sm:w-14 sm:text-lg", lg: "h-12 w-12 text-lg sm:h-16 sm:w-16 sm:text-xl" }[size];
  return (
    <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
      {numbers.map((n, i) => (
        <span key={i} className={cn("bg-gold shadow-gold grid place-items-center rounded-full font-bold text-primary-foreground", s)}>
          {String(n).padStart(2, "0")}
        </span>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="bg-glow px-4 pb-8 pt-12 text-center sm:pt-16">
      <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
      {subtitle && <p className="mt-3 text-muted-foreground">{subtitle}</p>}
    </div>
  );
}

export function Panel({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border bg-card p-5 sm:p-8", className)}>{children}</div>;
}

export function PrizeTierBar({ divisor }: { divisor: number }) {
  return (
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-secondary">
      <div className="bg-gold h-full rounded-full" style={{ width: `${Math.max(100 / divisor, 1)}%` }} />
    </div>
  );
}


export function StatCard({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-6">
      <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-accent-foreground">{icon}</div>
      <div className="mt-3 text-2xl font-bold sm:text-3xl">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

export function DrawRow({ draw }: { draw: Draw }) {
  return (
    <Link
      to="/draws/$drawNumber"
      params={{ drawNumber: String(draw.drawNumber) }}
      className="flex flex-col gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
    >
      <div>
        <div className="font-bold">Draw #{draw.drawNumber}</div>
        <div className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5" /> {fmtDate(draw.executedAt)}
        </div>
      </div>
      <Balls numbers={draw.winningNumbersArray} size="sm" />
      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="text-left sm:text-right">
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Prize Pool</div>
          <div className="font-semibold text-primary">{fmtCRO(draw.prizePool)}</div>
          <div className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">Prizes Paid</div>
          <div className="text-sm font-semibold">{fmtCRO(draw.totalPaid ?? 0)}</div>
        </div>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
    </Link>
  );
}

export function Loading() {
  return <div className="py-16 text-center text-muted-foreground">Loading…</div>;
}
