import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CONNECTION_FIELDS, CONFIGURED_MASK } from "@/lib/connection-settings";
import { adminFetch } from "@/lib/admin";
import { AdminTitle, ListState } from "@/components/admin";

export const Route = createFileRoute("/admin/settings")({ staticData: { sitemap: false }, head: () => ({ meta: [
  { title: "Site & Connection Settings · CRO Lotto" },
  { name: "description", content: "Manage CRO Lotto settings and connection credentials securely." },
  { property: "og:title", content: "Site & Connection Settings · CRO Lotto" },
  { property: "og:description", content: "CRO Lotto administration settings and connection configuration." },
  { property: "og:type", content: "website" },
  { name: "twitter:card", content: "summary" },
  { name: "robots", content: "noindex" },
] }), component: SettingsPage });

const HIDDEN = new Set(["id", "createdAt", "updatedAt"]);
const label = (k: string) => k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function SettingsPage() {
  const [saving, setSaving] = useState(false);
  const q = useQuery({ queryKey: ["admin", "site-settings"], queryFn: () => adminFetch("/api/admin/site-settings") });
  const qc = useQueryClient();
  const s: Record<string, unknown> = q.data?.settings ?? q.data ?? {};
  const fields = Object.entries(s).filter(([k, v]) => !HIDDEN.has(k) && (v === null || typeof v !== "object"));

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const body: Record<string, unknown> = {};
    for (const [k, v] of new FormData(e.currentTarget).entries()) {
      const orig = s[k];
      if (CONNECTION_FIELDS.some(field => field === k) && (!v || v === CONFIGURED_MASK)) continue;
      if (/mnemonic|secret|key|password/i.test(k) && !v) continue;
      body[k] = typeof orig === "number" ? Number(v) : typeof orig === "boolean" ? v === "true" : v;
    }
    setSaving(true);
    try {
      await adminFetch("/api/admin/site-settings", { method: "PUT", body });
      form.reset();
      toast.success("Settings saved");
      await qc.invalidateQueries({ queryKey: ["admin", "site-settings"] });
    } catch (x) { toast.error((x as Error).message); }
    finally { setSaving(false); }
  }

  return (
    <>
      <AdminTitle title="Site Settings" />
      <ListState q={q}>
        {(() => { const b = s["payoutBot"] as { address?: string | null; balance?: string | null; error?: string } | undefined; return (
          <div className="mb-6 rounded-xl border bg-card p-4 text-sm">
            <p className="font-semibold">Payment Bot wallet</p>
            {b?.address ? <p className="mt-1 break-all font-mono text-xs">{b.address} · {b.balance ?? "?"} CRO</p> : <p className="mt-1 text-muted-foreground">{b?.error ?? "Save a Payment Bot Mnemonic below to set up automatic prize payments."}</p>}
          </div>); })()}
        <form key={q.dataUpdatedAt} onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          {fields.filter(([k]) => !CONNECTION_FIELDS.some(field => field === k)).map(([k, v]) => {
            const secret = /mnemonic|secret|key|password/i.test(k);
            return (
              <label key={k} className="text-sm">
                <span className="mb-1 block font-medium">{label(k)}</span>
                {typeof v === "boolean" ? (
                  <select name={k} defaultValue={String(v)} className="w-full rounded-lg border bg-background px-3 py-2"><option value="true">Yes</option><option value="false">No</option></select>
                ) : (
                  <input name={k} type={secret ? "password" : typeof v === "number" ? "number" : "text"} step="any"
                    defaultValue={secret ? "" : String(v ?? "")} placeholder={secret ? (v ? CONFIGURED_MASK : "Not configured") : ""}
                    autoComplete="off" className="w-full rounded-lg border bg-background px-3 py-2 font-mono text-xs" />
                )}
              </label>
            );
          })}
          <fieldset className="grid min-w-0 gap-4 border-t pt-5 sm:col-span-2 sm:grid-cols-2">
            <legend className="pt-5 text-lg font-semibold">Connections & API Access</legend>
            {CONNECTION_FIELDS.map(k => (
              <label key={k} className="min-w-0 text-sm">
                <span className="mb-1 block font-medium">{k === "reownProjectId" ? "Reown Project ID" : k === "payoutApiUsername" ? "Payout API Username" : "Payout API Password"}</span>
                <input name={k} type="password" defaultValue="" placeholder={s[k] ? CONFIGURED_MASK : "Not configured"}
                  autoComplete="new-password" spellCheck={false} minLength={k === "payoutApiPassword" ? 12 : undefined}
                  className="w-full rounded-lg border bg-background px-3 py-2 font-mono text-sm" />
              </label>
            ))}
          </fieldset>
          <div className="flex justify-end sm:col-span-2"><Button type="submit" disabled={saving}><Save className="h-4 w-4" />{saving ? "Saving…" : "Save Settings"}</Button></div>
        </form>
      </ListState>
    </>
  );
}
