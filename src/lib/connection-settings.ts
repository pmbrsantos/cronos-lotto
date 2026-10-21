export const CONFIGURED_MASK = "*********";
export const CONNECTION_FIELDS = ["reownProjectId"] as const;

type ConnectionSettings = { reown_project_id?: string | null };

export function maskedConnections(s: ConnectionSettings) {
  return { reownProjectId: s.reown_project_id ? CONFIGURED_MASK : "" };
}

export async function connectionUpdates(body: Record<string, unknown>) {
  const update: { reown_project_id?: string } = {};
  const v = body["reownProjectId"];
  if (v == null || v === "" || v === CONFIGURED_MASK) return update;
  if (typeof v !== "string") throw new Error("Invalid connection setting");
  const projectId = v.trim();
  if (!/^[0-9a-fA-F]{32}$/.test(projectId)) throw new Error("Reown Project ID must contain 32 hexadecimal characters");
  update.reown_project_id = projectId;
  return update;
}
