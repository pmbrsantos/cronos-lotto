import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { LayoutDashboard, Users, Dices, Ticket, Trophy, UserCog, Settings, Clock, LogOut, Lock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { login, logout, me, needsSetup, setupFirstAdmin } from "@/lib/admin";
import { Loading } from "@/components/lotto";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin · CRO Lotto" },
      { name: "description", content: "CRO Lotto admin panel for managing draws, tickets, prizes and settings." },
      { property: "og:title", content: "Admin · CRO Lotto" },
      { property: "og:description", content: "CRO Lotto admin panel." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminLayout,
});

const NAV = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/participants", label: "Participants", icon: Users },
  { to: "/admin/draws", label: "Draws", icon: Dices },
  { to: "/admin/tickets", label: "Tickets", icon: Ticket },
  { to: "/admin/prizes", label: "Prizes", icon: Trophy },
  { to: "/admin/users", label: "Admin Users", icon: UserCog },
  { to: "/admin/settings", label: "Settings", icon: Settings },
  { to: "/admin/jobs", label: "Jobs", icon: Clock },
] as const;

function AdminLayout() {
  const [session, setSession] = useState<string | null | undefined>(undefined);
  const qc = useQueryClient();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") { setSession(s?.user.id ?? null); qc.removeQueries({ queryKey: ["admin"] }); }
    });
    return () => data.subscription.unsubscribe();
  }, [qc]);
  const user = useQuery({ queryKey: ["admin", "me", session], queryFn: me, enabled: !!session, retry: false });

  if (session === undefined || (session && user.isLoading)) return <Loading />;
  if (!session || user.error) return <LoginForm />;
  const u = user.data?.user ?? {};
  if (!u.isAdmin) return <Centered><p className="mb-4">This account doesn't have admin access.</p><button className="underline" onClick={logout}>Sign out</button></Centered>;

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

function LoginForm() {
  const setup = useQuery({ queryKey: ["admin-setup"], queryFn: needsSetup, retry: false });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const first = setup.data === true;
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email")), password = String(f.get("password"));
    setBusy(true); setErr(null);
    try {
      if (first) await setupFirstAdmin({ email, password, name: String(f.get("name") ?? "") });
      await login(email, password);
    } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  }
  if (setup.isLoading) return <Loading />;
  return (
    <div className="mx-auto max-w-sm px-4 py-16">
      <div className="rounded-xl border bg-card p-6">
        <div className="mb-2 flex items-center gap-2 text-lg font-bold"><Lock className="h-5 w-5 text-primary" /> {first ? "Create the first admin" : "Admin sign in"}</div>
        {first && <p className="mb-4 text-sm text-muted-foreground">No admin exists yet. The account you create here becomes the main admin.</p>}
        <form onSubmit={submit} className="space-y-3">
          {first && <input name="name" placeholder="Name" className="w-full rounded-lg border bg-background px-3 py-2" />}
          <input name="email" type="email" required placeholder="Email" autoComplete="email" className="w-full rounded-lg border bg-background px-3 py-2" />
          <input name="password" type="password" required minLength={8} placeholder="Password" autoComplete={first ? "new-password" : "current-password"} className="w-full rounded-lg border bg-background px-3 py-2" />
          {err && <p className="text-sm text-destructive">{err}</p>}
          <button disabled={busy} className="bg-gold w-full rounded-lg py-2 font-semibold text-primary-foreground disabled:opacity-60">{busy ? "Please wait…" : first ? "Create admin" : "Sign in"}</button>
        </form>
      </div>
    </div>
  );
}
