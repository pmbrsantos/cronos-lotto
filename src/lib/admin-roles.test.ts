// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), rpc: vi.fn(), listUsers: vi.fn(), createUser: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc, auth: { getUser: mocks.getUser, admin: { listUsers: mocks.listUsers, createUser: mocks.createUser } } } }));
import { handle } from "./lotto.server";

let role: string | null;
let writes: { table: string; op: string; row: any }[];
const call = (method: string, path: string, body: unknown = {}, token = "session") =>
  handle({ method, path, body, query: new URLSearchParams(), headers: new Headers({ authorization: `Bearer ${token}` }) });
const signedIn = (providers: string[]) => mocks.getUser.mockResolvedValue({ data: { user: { id: "u1", email: "a@example.com", app_metadata: { providers } } } });

beforeEach(() => {
  vi.clearAllMocks();
  role = "ADMIN"; writes = [];
  signedIn(["google"]);
  mocks.from.mockImplementation((table: string) => {
    const data = () => table === "user_roles" ? (role ? { user_id: "u1", role, is_active: true } : null) : null;
    const b: any = {
      select: () => b, eq: () => b, order: () => b, limit: () => b, gte: () => b,
      insert: (row: any) => { writes.push({ table, op: "insert", row }); return b; },
      update: (row: any) => { writes.push({ table, op: "update", row }); return b; },
      maybeSingle: async () => ({ data: data(), error: null }), single: async () => ({ data: data(), error: null }),
      then: (res: (v: unknown) => unknown) => Promise.resolve({ data: [], count: 0, error: null }).then(res),
    };
    return b;
  });
});

const superOnly: [string, string, unknown][] = [
  ["PUT", "/api/admin/site-settings", { minimumPrize: 1000, payoutMaxPerDay: 5000 }],
  ["POST", "/api/admin/payouts/run", {}],
  ["POST", "/api/admin/payouts/clear-wallet", {}],
  ["POST", "/api/admin/jobs/draw", {}],
  ["POST", "/api/admin/jobs/sync", {}],
  ["POST", "/api/admin/wallets/w1/ban", {}],
  ["POST", "/api/admin/prizes/cancel-expired", {}],
];

describe("money and rule changes are for the super admin only", () => {
  it.each(superOnly)("%s %s is refused for an ordinary admin without touching anything", async (method, path, body) => {
    const res = await call(method, path, body);
    expect(res.status).toBe(403);
    expect(writes).toEqual([]);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("a super admin can save valid settings, and invalid ones change nothing", async () => {
    role = "SUPER_ADMIN";
    expect((await call("PUT", "/api/admin/site-settings", { payoutMaxPerDay: 5001 })).status).toBe(400);
    expect((await call("PUT", "/api/admin/site-settings", { chainRestUrl: "https://evil.example" })).status).toBe(400);
    expect(writes).toEqual([]);
    expect((await call("PUT", "/api/admin/site-settings", { payoutMaxPerRun: 300 })).status).toBe(200);
    expect(writes.find((w) => w.table === "site_settings")?.row).toMatchObject({ payout_max_per_run: 300 });
    expect(writes.some((w) => w.table === "admin_audit_log" && w.row.action === "settings_update")).toBe(true);
  });

  it("an account that did not sign in with Google has no admin access, whatever its role", async () => {
    role = "SUPER_ADMIN";
    signedIn(["email"]);
    expect((await call("GET", "/api/admin/site-settings")).status).toBe(403);
    expect((await call("POST", "/api/admin/payouts/run")).status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("refuses to make an existing password account an admin", async () => {
    role = "SUPER_ADMIN";
    mocks.createUser.mockResolvedValue({ data: { user: null }, error: { message: "already registered" } });
    mocks.listUsers.mockResolvedValue({ data: { users: [{ id: "x", email: "new@example.com", email_confirmed_at: null, identities: [{ provider: "email" }] }] } });
    const res = await call("POST", "/api/admin/users", { email: "new@example.com" });
    expect(res.status).toBe(409);
    expect(writes.some((w) => w.table === "user_roles")).toBe(false);
  });
});
