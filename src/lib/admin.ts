// Admin client for the existing CRO Lotto server. Sign-in returns a token that is sent as a bearer header.
export const ORIGIN = "https://lotto-cro.tedcrypto.io";
const TOKEN_KEY = "cro-lotto-admin-token";

export const getToken = () => (typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY));
export const setToken = (t: string | null) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function adminFetch<T = any>(path: string, opts: { method?: string; body?: unknown; params?: Record<string, string> | undefined } = {}): Promise<T> {
  const url = new URL(ORIGIN + path);
  Object.entries(opts.params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const t = getToken();
  if (t) headers['Authorization'] = `Bearer ${t}`;
  const res = await fetch(url, { method: opts.method ?? "GET", headers, body: opts.body ? JSON.stringify(opts.body) : null });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    if (res.status === 401) setToken(null);
    throw new AdminError(res.status, e.details || e.error || e.message || `Request failed (${res.status})`);
  }
  return res.json().catch(() => ({})) as Promise<T>;
}

// Responses wrap lists in different keys; pick the first array found.
export function pickList(r: any): any[] {
  if (Array.isArray(r)) return r;
  if (r && typeof r === "object") {
    for (const v of Object.values(r)) if (Array.isArray(v)) return v;
    for (const v of Object.values(r)) if (v && typeof v === "object") { const l = pickList(v); if (l.length) return l; }
  }
  return [];
}

export const toNums = (v: unknown): number[] =>
  Array.isArray(v) ? v.map(Number) : typeof v === "string" ? v.split(/[,\s-]+/).filter(Boolean).map(Number) : [];

export const login = (email: string, password: string) =>
  adminFetch<{ token: string; user: any }>("/auth/login", { method: "POST", body: { email, password } });
export const me = () => adminFetch<{ user: any }>("/auth/me");
