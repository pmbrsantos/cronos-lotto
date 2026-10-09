import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Play, RotateCw, Square, Terminal } from "lucide-react";
import { toast } from "sonner";
import { adminFetch, pickList } from "@/lib/admin";
import { AdminTitle, Badge, Btn, ListState, statusTone } from "@/components/admin";

export const Route = createFileRoute("/admin/supervisor")({ component: Supervisor });

function Supervisor() {
  const q = useQuery({ queryKey: ["admin", "supervisor"], queryFn: () => adminFetch("/api/admin/supervisor/processes").then(pickList), refetchInterval: 5000 });
  const qc = useQueryClient();
  const [logs, setLogs] = useState<string | null>(null);
  const control = async (name: string, action: string) => {
    if (action === "stop" && !confirm(`Stop ${name}?`)) return;
    try { await adminFetch(`/api/admin/supervisor/processes/${name}/control`, { method: "POST", body: { action } }); toast.success(`${name}: ${action}`); qc.invalidateQueries({ queryKey: ["admin", "supervisor"] }); }
    catch (x) { toast.error((x as Error).message); }
  };
  return (
    <>
      <AdminTitle title="Supervisor" actions={<span className="text-xs text-muted-foreground">Auto-refreshing every 5s</span>} />
      <ListState q={q}>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(q.data ?? []).map((p: any) => {
            const state = p.statename ?? p.stateName ?? String(p.state);
            const running = /running/i.test(state);
            return (
              <div key={p.name} className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between"><b>{p.name}</b><Badge tone={statusTone(state)}>{state}</Badge></div>
                <p className="mt-2 text-xs text-muted-foreground">{p.description ?? (p.pid ? `PID ${p.pid}` : "")}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {running
                    ? <Btn tone="danger" onClick={() => control(p.name, "stop")}><Square className="h-3.5 w-3.5" /> Stop</Btn>
                    : <Btn onClick={() => control(p.name, "start")}><Play className="h-3.5 w-3.5" /> Start</Btn>}
                  <Btn onClick={() => control(p.name, "restart")}><RotateCw className="h-3.5 w-3.5" /> Restart</Btn>
                  <Btn onClick={async () => {
                    try { const r = await adminFetch(`/api/admin/supervisor/processes/${p.name}/logs`, { params: { type: "stdout", lines: "100" } }); setLogs(typeof r === "string" ? r : r.logs ?? r.content ?? JSON.stringify(r, null, 2)); }
                    catch (x) { toast.error((x as Error).message); }
                  }}><Terminal className="h-3.5 w-3.5" /> Logs</Btn>
                </div>
              </div>
            );
          })}
        </div>
      </ListState>
      {logs !== null && (
        <div className="mt-6 rounded-xl border bg-card p-4">
          <div className="mb-2 flex justify-between"><b>Logs</b><button className="text-sm text-muted-foreground" onClick={() => setLogs(null)}>Close</button></div>
          <pre className="max-h-96 overflow-auto whitespace-pre-wrap text-xs">{logs}</pre>
        </div>
      )}
    </>
  );
}
