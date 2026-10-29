import { Link } from "@tanstack/react-router";
import { BarChart3, Gem, History, Home, Info, ShieldCheck, Ticket, Wallet } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { trackVisit } from "@/lib/visits";

const NAV = [
  { to: "/", label: "Home", icon: Home },
  { to: "/how-it-works", label: "How It Works", icon: Info },
  { to: "/draws", label: "Draws", icon: History },
  { to: "/stats", label: "Stats", icon: BarChart3 },
  { to: "/validator", label: "Validator", icon: ShieldCheck },
] as const;

export function SiteLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    trackVisit();
    try { const s = JSON.parse(localStorage.getItem("crolotto:wallet") ?? "null"); if (s?.address) trackVisit(s.address); } catch { /* ignore */ }
  }, []);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="bg-gold grid h-9 w-9 place-items-center rounded-lg text-primary-foreground"><Gem className="h-5 w-5" /></span>
            CRO <span className="text-primary">Lotto</span>
          </Link>
          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
                className="rounded-lg border border-transparent px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                activeProps={{ className: "!border-primary/30 bg-accent !text-accent-foreground" }}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/tickets" aria-label="My Tickets" className="inline-flex items-center gap-2 rounded-lg border border-primary/40 px-3 py-2 text-sm font-semibold text-primary"
              activeProps={{ className: "bg-accent" }}>
              <Ticket className="h-4 w-4" /> <span className="hidden sm:inline">My Tickets</span>
            </Link>
            <Link to="/prizes" aria-label="My Prizes" className="bg-gold inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-primary-foreground">
              <Wallet className="h-4 w-4" /> <span className="hidden sm:inline">My Prizes</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24 md:pb-0">{children}</main>

      <footer className="hidden border-t md:block">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="text-lg font-bold">CRO <span className="text-primary">Lotto</span></div>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">A no-loss lottery on the Cronos network. Stake CRO and earn tickets automatically.</p>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Quick links</div>
            <ul className="mt-3 space-y-2 text-sm">
              {NAV.map((n) => <li key={n.to}><Link to={n.to} className="hover:text-primary">{n.label}</Link></li>)}
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Community</div>
            <ul className="mt-3 space-y-2 text-sm">
              <li><a href="https://twitter.com/CROLotto" target="_blank" rel="noreferrer" className="hover:text-primary">Twitter</a></li>
              <li><a href="https://discord.gg/crolotto" target="_blank" rel="noreferrer" className="hover:text-primary">Discord</a></li>
              <li><a href="https://t.me/crolotto" target="_blank" rel="noreferrer" className="hover:text-primary">Telegram</a></li>
            </ul>
          </div>
        </div>
        <div className="border-t py-5 text-center text-xs text-muted-foreground">
          © 2026 CRO Lotto · Inspired by TedLotto ❤️ · Built on the Cronos Network · v2.0
        </div>
      </footer>

      {/* Mobile app-style bottom navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
              className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted-foreground"
              activeProps={{ className: "!text-primary" }}>
              <n.icon className="h-5 w-5" />
              {n.label === "How It Works" ? "Guide" : n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
