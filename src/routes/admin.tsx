import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { LayoutDashboard, Users, Dices, Ticket, Trophy, UserCog, Settings, Clock, Wallet, LogOut, Lock, BarChart3 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { loginWithGoogle, logout, me, needsSetup, setupFirstAdmin } from "@/lib/admin";
import { Loading } from "@/components/lotto";

export const Route = createFileRoute("/admin")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin · CRO Lotto" },
      { name: "description", content: "CRO Lotto admin panel for managing draws, tickets, prizes and settings." },
      { property: "og:title", content: "Admin · CRO Lotto" },
      { property: "og:description", content: "CRO Lotto admin panel." },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/statistics", label: "Statistics", icon: BarChart3 },
  { to: "/admin/participants", label: "Participants", icon: Users },
  { to: "/admin/draws", label: "Draws", icon: Dices },
  { to: "/admin/tickets", label: "Tickets", icon: Ticket },
  { to: "/admin/prizes", label: "Prizes", icon: Trophy },
  { to: "/admin/payouts", label: "Payouts", icon: Wallet },
  { to: "/admin/jobs", label: "Jobs", icon: Clock },
  { to: "/admin/users", label: "Admin Users", icon: UserCog },
  { to: "/admin/settings", label: "Settings", icon: Settings },
] as const;

function AdminLayout() {
  const [session, setSession] = useState<string | null | undefined>(undefined);
  const qc = useQueryClient();
  useEffect(() => {
    // Session id is part of every admin query key, so switching accounts refetches on its own;
    // removing active queries here left the "me" check pending forever after the Google return.
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s?.user.id ?? null);
      if (event === "SIGNED_OUT") qc.clear();
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);
  const user = useQuery({ queryKey: ["admin", "me", session], queryFn: me, enabled: !!session, retry: false });

  if (session === undefined || (session && user.isLoading)) return <Loading />;
  if (!session || user.error) return <LoginForm />;
  const u = user.data?.user ?? {};
  if (!u.isAdmin) return <NoAccess email={u.email} />;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 md:flex-row">
      <aside className="md:w-56 md:shrink-0">
        <div className="mb-3 px-2">
          <div className="font-bold">CRO Lotto Admin</div>
          <div className="truncate text-xs text-muted-foreground">{u.email}</div>
        </div>
        <nav className="flex gap-1 overflow-x-auto pb-2 md:flex-col md:pb-0">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/admin" }}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-transparent px-3 py-2 text-sm text-muted-foreground"
              activeProps={{ className: "!border-primary/30 bg-accent !text-accent-foreground" }}>
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
          <button onClick={logout} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground md:mt-4">
            <LogOut className="h-4 w-4" /> Sign Out
          </button>
        </nav>
      </aside>
      <section className="min-w-0 flex-1"><Outlet /></section>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-sm px-4 py-20 text-center">{children}</div>;
}

function NoAccess({ email }: { email?: string }) {
  const setup = useQuery({ queryKey: ["admin-setup"], queryFn: needsSetup, retry: false });
  const qc = useQueryClient();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (setup.isLoading) return <Loading />;
  async function claim() {
    setBusy(true); setErr(null);
    try { await setupFirstAdmin({}); await qc.invalidateQueries({ queryKey: ["admin"] }); }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  return (
    <Centered>
      {setup.data ? (
        <>
          <p className="mb-2 font-semibold">No admin exists yet.</p>
          <p className="mb-4 text-sm text-muted-foreground">Make {email} the main admin?</p>
          <button disabled={busy} onClick={claim} className="bg-gold mb-4 w-full rounded-lg py-2 font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Please wait…" : "Make me the main admin"}</button>
        </>
      ) : <p className="mb-4">{email} doesn't have admin access.</p>}
      {err && <p className="mb-3 text-sm text-destructive">{err}</p>}
      <button className="underline" onClick={logout}>Sign out</button>
    </Centered>
  );
}

function LoginForm() {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function go() {
    setBusy(true); setErr(null);
    try { await loginWithGoogle(); } catch (x) { setErr((x as Error).message); setBusy(false); }
  }
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="rounded-xl border bg-card p-6 text-center">
        <div className="mb-2 flex items-center justify-center gap-2 text-lg font-bold"><Lock className="h-5 w-5 text-primary" /> Admin sign in</div>
        <p className="mb-5 text-sm text-muted-foreground">Sign in with the Google account an admin added for you.</p>
        <button disabled={busy} onClick={go} className="bg-gold w-full rounded-lg py-2 font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Please wait…" : "Sign in with Google"}</button>
        {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
      </div>
    </div>
  );
}
