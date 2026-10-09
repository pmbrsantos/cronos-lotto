import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTable, AdminTitle, Badge, Btn, ListState, statusTone, useAdminList } from "@/components/admin";
import { shortAddr } from "@/lib/api";

export const Route = createFileRoute("/admin/users")({ component: Users });

function Users() {
  const q = useAdminList("users", "/api/admin/users");
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "users"] });

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!f['walletAddress']) delete f['walletAddress'];
    try { await adminFetch("/api/admin/users", { method: "POST", body: f }); toast.success("User added"); setOpen(false); refresh(); }
    catch (x) { toast.error((x as Error).message); }
  }
  async function remove(u: any) {
    if (!confirm(`Remove ${u.email}?`)) return;
    try { await adminFetch(`/api/admin/users/${u.id}`, { method: "DELETE" }); toast.success("Removed"); refresh(); }
    catch (x) { toast.error((x as Error).message); }
  }
  const input = "w-full rounded-lg border bg-background px-3 py-2 text-sm";
  return (
    <>
      <AdminTitle title="Admin Users" actions={<Btn tone="gold" onClick={() => setOpen(!open)}><Plus className="h-4 w-4" /> Add User</Btn>} />
      {open && (
        <form onSubmit={add} className="mb-6 grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2">
          <input name="email" type="email" required placeholder="Email" className={input} />
          <input name="name" placeholder="Name" className={input} />
          <input name="password" type="password" required minLength={8} placeholder="Password" autoComplete="new-password" className={input} />
          <input name="walletAddress" placeholder="Wallet (optional)" className={input} />
          <select name="role" className={input} defaultValue="ADMIN"><option>ADMIN</option><option>SUPER_ADMIN</option></select>
          <div><Btn tone="gold">Save</Btn></div>
        </form>
      )}
      <ListState q={q}>
        <AdminTable rows={q.data ?? []} cols={[
          { header: "Email", cell: (r) => r.email },
          { header: "Name", cell: (r) => r.name ?? "—" },
          { header: "Wallet", cell: (r) => <span className="font-mono text-xs">{r.walletAddress ? shortAddr(r.walletAddress) : "—"}</span> },
          { header: "Role", cell: (r) => <Badge tone="warn">{r.role}</Badge> },
          { header: "Status", cell: (r) => { const s = r.isActive === false ? "Inactive" : "Active"; return <Badge tone={statusTone(s)}>{s}</Badge>; } },
          { header: "Actions", cell: (r) => <Btn tone="danger" title="Remove" onClick={() => remove(r)}><Trash2 className="h-4 w-4" /></Btn> },
        ]} />
      </ListState>
    </>
  );
}
