export const CONFIGURED_MASK = "*********";
export const CONNECTION_FIELDS = ["payoutApiUsername", "payoutApiPassword", "reownProjectId"] as const;

type ConnectionSettings = { payout_username?: string | null; payout_password_hash?: string | null; reown_project_id?: string | null };
type PayoutFallback = { username?: string | undefined; password?: string | undefined };

export function maskedConnections(s: ConnectionSettings, fallback: PayoutFallback) {
  return {
    payoutApiUsername: s.payout_username || fallback.username ? CONFIGURED_MASK : "",
    payoutApiPassword: s.payout_password_hash || fallback.password ? CONFIGURED_MASK : "",
    reownProjectId: s.reown_project_id ? CONFIGURED_MASK : "",
  };
}

export async function connectionUpdates(body: Record<string, unknown>, s: ConnectionSettings, fallback: PayoutFallback) {
  const update: { payout_username?: string; payout_password_hash?: string; reown_project_id?: string } = {};
  const replacement = (key: string) => {
    const v = body[key];
    if (v == null || v === "" || v === CONFIGURED_MASK) return "";
    if (typeof v !== "string") throw new Error("Invalid connection setting");
    return v;
  };
  const username = replacement("payoutApiUsername").trim();
  const password = replacement("payoutApiPassword");
  const projectId = replacement("reownProjectId").trim();
  if (username && (username.includes(":") || /[\r\n]/.test(username))) throw new Error("Payout API username cannot contain colons or line breaks");
  if (password && password.length < 12) throw new Error("Payout API password must be at least 12 characters");
  if (projectId && !/^[0-9a-fA-F]{32}$/.test(projectId)) throw new Error("Reown Project ID must contain 32 hexadecimal characters");
  if (username || password) {
    const effectiveUsername = username || s.payout_username || fallback.username;
    const effectivePassword = password || (!s.payout_password_hash ? fallback.password : undefined);
    if (!effectiveUsername) throw new Error("Payout API username is required");
    if (!s.payout_password_hash && !effectivePassword) throw new Error("Payout API password is required");
    update.payout_username = effectiveUsername;
    if (effectivePassword) {
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(effectivePassword));
      update.payout_password_hash = [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
    }
  }
  if (projectId) update.reown_project_id = projectId;
  return update;
}