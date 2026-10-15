import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { adminFetch } from "@/lib/admin";
import { AdminTitle, Btn, ListState } from "@/components/admin";

export const Route = createFileRoute("/admin/settings")({ staticData: { sitemap: false }, component: SettingsPage });

const HIDDEN = new Set(["id", "createdAt", "updatedAt"]);
const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function SettingsPage() {
  const q = useQuery({ queryKey: ["admin", "site-settings"], queryFn: () => adminFetch("/api/admin/site-settings") });
  const qc = useQueryClient();
  const s: Record<string, unknown> = q.data?.settings ?? q.data ?? {};
  const fields = Object.entries(s).filter(([k, v]) => !HIDDEN.has(k) && (v === null || typeof v !== "object"));

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body: Record<string, unknown> = {};
    for (const [k, v] of new FormData(e.currentTarget).entries()) {
      const orig = s[k];
      if (/mnemonic|password/i.test(k) && !v) continue; // keep existing secret
      body[k] = typeof orig === "number" ? Number(v) : typeof orig === "boolean" ? v === "true" : v;
    }
    try { await adminFetch("/api/admin/site-settings", { method: "PUT", body }); toast.success("Settings saved"); qc.invalidateQueries({ queryKey: ["admin", "site-settings"] }); }
    catch (x) { toast.error((x as Error).message); }
  }

  return (
    <>
      <AdminTitle title="Site Settings" />
      <ListState q={q}>
        <form onSubmit={save} className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
          {fields.map(([k, v]) => {
            const secret = /mnemonic|secret|key|password/i.test(k);
            return (
              <label key={k} className="text-sm">
                <span className="mb-1 block font-medium">{label(k)}</span>
                {typeof v === "boolean" ? (
                  <select name={k} defaultValue={String(v)} className="w-full rounded-lg border bg-background px-3 py-2"><option value="true">Yes</option><option value="false">No</option></select>
                ) : (
                  <input name={k} type={secret ? "password" : typeof v === "number" ? "number" : "text"} step="any"
                    defaultValue={secret ? "" : String(v ?? "")} placeholder={secret ? "Leave empty to keep the current value" : ""}
                    autoComplete="off" className="w-full rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
                )}
              </label>
            );
          })}
          <div className="sm:col-span-2 flex justify-end"><Btn tone="gold"><Save className="h-4 w-4" /> Save Settings</Btn></div>
        </form>
      </ListState>
    </>
  );
}
