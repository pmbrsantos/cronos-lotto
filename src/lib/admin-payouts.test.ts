// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { payoutPage, payoutRange } from "./payout-pagination";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), range: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { handle } from "./lotto.server";

describe("Admin payout history", () => {
  const history = Array.from({ length: 1204 }, (_, i) => ({ id: String(i), started_at: "2026-10-25T00:00:00Z" }));
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin", app_metadata: { providers: ["google"] } } } });
    const role = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true, role: "ADMIN" }, error: null }) };
    const runs = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), range: mocks.range };
    mocks.range.mockImplementation((start, end) => Promise.resolve({ data: history.slice(start, end + 1), count: history.length, error: null }));
    const items: any = { select: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), not: vi.fn().mockReturnThis(), limit: vi.fn().mockResolvedValue({ data: [{ run_id: "0", tx_hash: "A" }, { run_id: "0", tx_hash: "B" }, { run_id: "0", tx_hash: "A" }], error: null }) };
    mocks.from.mockImplementation(table => table === "user_roles" ? role : table === "payout_run_items" ? items : runs);
  });
  const request = (query: string, auth = true) => handle({ method: "GET", path: "/api/admin/payouts", query: new URLSearchParams(query), body: null, headers: new Headers(auth ? { authorization: "Bearer test-token" } : {}) });

  it("returns 50 runs by default", async () => {
    const response = await request("");
    expect((response.body as { runs: unknown[] }).runs).toHaveLength(50);
    expect(mocks.range).toHaveBeenCalledWith(0, 49);
    expect((response.body as { runs: { tx_count: number }[] }).runs[0]?.tx_count).toBe(2);
  });
  it("supports 100-run pages and next/previous offsets", async () => {
    const first = await request("limit=100&offset=0");
    const next = await request("limit=100&offset=100");
    const previous = await request("limit=100&offset=0");
    expect((first.body as { runs: unknown[] }).runs).toHaveLength(100);
    expect((next.body as { runs: { id: string }[] }).runs[0]?.id).toBe("100");
    expect(previous.body).toEqual(first.body);
  });
  it("All returns every run beyond the database page limit", async () => {
    const { body } = await request("limit=all&offset=500");
    const result = body as { runs: { id: string }[]; total: number; offset: number };
    expect(result.total).toBe(1204);
    expect(result.runs).toHaveLength(1204);
    expect(new Set(result.runs.map(run => run.id)).size).toBe(1204);
    expect(result.offset).toBe(0);
    expect(mocks.range).toHaveBeenCalledTimes(3);
  });
  it("normalizes malformed pagination", () => {
    expect(payoutRange(new URLSearchParams("limit=999&offset=-5"))).toEqual({ limit: 50, offset: 0 });
    expect(payoutPage("NaN")).toBe(1);
  });
  it("requires admin authentication", async () => {
    expect((await request("limit=all", false)).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});