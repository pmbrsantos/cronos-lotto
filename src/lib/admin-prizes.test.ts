// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { payoutRange } from "./payout-pagination";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), range: vi.fn(), ilike: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { handle } from "./lotto.server";

const FILTERED = "cro16xqxtjfu67h4epg8d4an9qysntc0mfx6xzeru3";
const history = Array.from({ length: 480 }, (_, i) => ({
  id: String(i), match_count: i % 2 ? 2 : 3, amount: i % 2 ? 5 : 9.2, status: "PENDING", paid_at: null, transaction_hash: null,
  expires_at: "2026-11-28T21:00:00Z", created_at: `2026-10-2${(i % 9) + 1}T21:00:00Z`,
  wallets: { address: i % 3 ? `cro1wallet${i}` : FILTERED },
  tickets: { number: "01-02-03-04-05-06" }, draws: { draw_number: 2490 },
}));
const matching = history.filter((p) => p.wallets.address === FILTERED);

describe("Admin prizes pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin", app_metadata: { providers: ["google"] } } } });
    const role = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true, role: "ADMIN" }, error: null }) };
    const prizes: Record<string, unknown> = { select: vi.fn().mockReturnThis(), order: mocks.order.mockReturnThis(), range: mocks.range };
    prizes["ilike"] = mocks.ilike;
    mocks.ilike.mockImplementation(() => prizes);
    mocks.range.mockImplementation((start: number, end: number) => {
      const filtered = mocks.ilike.mock.calls.length > 0;
      const source = filtered ? matching : history;
      return Promise.resolve({ data: source.slice(start, end + 1), count: source.length, error: null });
    });
    mocks.from.mockImplementation((table: string) => table === "user_roles" ? role : prizes);
  });
  const request = (query: string, authenticated = true) => handle({
    method: "GET", path: "/api/admin/prizes", query: new URLSearchParams(query), body: null,
    headers: new Headers(authenticated ? { authorization: "Bearer test-token" } : {}),
  });

  it("shows 50 prizes per page by default", async () => {
    const { body } = await request("");
    expect((body as { prizes: unknown[] }).prizes).toHaveLength(50);
    expect(mocks.range).toHaveBeenCalledWith(0, 49);
  });
  it("supports 100-prize pages and jumping to page 2", async () => {
    const { body } = await request("limit=100&offset=100");
    expect((body as { prizes: unknown[] }).prizes).toHaveLength(100);
    expect(mocks.range).toHaveBeenCalledWith(100, 199);
  });
  it("All returns every prize, not just the first page", async () => {
    const { body } = await request("limit=all&offset=0");
    const result = body as { prizes: { id: string }[]; total: number };
    expect(result.total).toBe(480);
    expect(result.prizes).toHaveLength(480);
    expect(new Set(result.prizes.map((p) => p.id)).size).toBe(480);
    expect(mocks.order).toHaveBeenCalledWith("id", { ascending: false });
  });
  it("wallet filter narrows both the rows and the total", async () => {
    const { body } = await request("limit=50&offset=0&wallet=6xqxt");
    const result = body as { prizes: { walletAddress: string }[]; total: number };
    expect(mocks.ilike).toHaveBeenCalledWith("wallets.address", "%6xqxt%");
    expect(result.total).toBe(matching.length);
    expect(result.prizes.length).toBeGreaterThan(0);
    expect(result.prizes.every((p) => p.walletAddress === FILTERED)).toBe(true);
  });
  it("normalizes malformed pagination", () => {
    expect(payoutRange(new URLSearchParams("limit=999&offset=-5"))).toEqual({ limit: 50, offset: 0 });
  });
  it("keeps prize history restricted to signed-in admins", async () => {
    expect((await request("limit=all", false)).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
