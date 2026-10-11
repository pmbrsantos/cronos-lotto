// Admin client for the built-in CRO Lotto server. Admins sign in with Lovable Cloud; the session token is sent as a bearer header.
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";

export const ORIGIN = "/api/public/lotto";

export class AdminError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function token() {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function adminFetch<T = any>(path: string, opts: { method?: string; body?: unknown; params?: Record<string, string> | undefined } = {}): Promise<T> {
  const url = new URL(ORIGIN + path, window.location.origin);
  Object.entries(opts.params ?? {}).forEach(([k, v]) => url.searchParams.set(k, v));
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const t = await token();
  if (t) headers["Authorization"] = `Bearer ${t}`;
  const res = await fetch(url, { method: opts.method ?? "GET", headers, body: opts.body ? JSON.stringify(opts.body) : null });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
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

export const POST_LOGIN_KEY = "cro-lotto:post-login";
export async function loginWithGoogle() {
  // Return to the public origin; the root layout forwards to /admin once the session is set.
  sessionStorage.setItem(POST_LOGIN_KEY, "/admin");
  const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
  if (r.error) { sessionStorage.removeItem(POST_LOGIN_KEY); throw r.error instanceof Error ? r.error : new Error(String(r.error)); }
  if (!r.redirected) sessionStorage.removeItem(POST_LOGIN_KEY);
}
export const logout = () => supabase.auth.signOut();
export const me = () => adminFetch<{ user: any }>("/auth/me");
export const needsSetup = () => adminFetch<{ needsSetup: boolean }>("/auth/setup").then((r) => r.needsSetup);
export const setupFirstAdmin = (body: { name?: string }) =>
  adminFetch("/auth/setup", { method: "POST", body });
