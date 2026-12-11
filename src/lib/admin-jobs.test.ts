// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { payoutRange } from "./payout-pagination";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), range: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { handle } from "./lotto.server";

// The database answers at most 100 rows per request, so All must be read in chunks.
const CAP = 100;
const history = Array.from({ length: 120 }, (_, i) => ({
  id: String(i), type: i % 3 ? "WALLET_STAKE" : "DRAW", status: i % 7 ? "COMPLETED" : "FAILED",
  started_at: `2026-11-0${(i % 9) + 1}T03:00:00Z`, created_at: `2026-11-0${(i % 9) + 1}T03:00:00Z`,
  completed_at: null, error: null, metadata: { synced: i }, progress: 100,
}));

describe("Admin jobs pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin", app_metadata: { providers: ["google"] } } } });
    const role = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true, role: "ADMIN" }, error: null }) };
    const jobs = { select: vi.fn().mockReturnThis(), order: mocks.order.mockReturnThis(), range: mocks.range };
    mocks.range.mockImplementation((start: number, end: number) => {
      const size = Math.min(end - start + 1, CAP);
      return Promise.resolve({ data: history.slice(start, start + size), count: history.length, error: null });
    });
    mocks.from.mockImplementation((table: string) => table === "user_roles" ? role : jobs);
  });
  const request = (query: string, authenticated = true) => handle({
    method: "GET", path: "/api/admin/jobs", query: new URLSearchParams(query), body: null,
    headers: new Headers(authenticated ? { authorization: "Bearer test-token" } : {}),
  });

  it("shows 50 jobs per page by default", async () => {
    const { body } = await request("");
    expect((body as { jobs: unknown[] }).jobs).toHaveLength(50);
    expect(mocks.range).toHaveBeenCalledWith(0, 49);
  });
  it("supports 100-job pages and jumping to page 2", async () => {
    const { body } = await request("limit=100&offset=100");
    const result = body as { jobs: { id: string }[]; total: number };
    expect(mocks.range).toHaveBeenCalledWith(100, 199);
    expect(result.jobs).toHaveLength(20);
    expect(result.total).toBe(120);
  });
  it("All returns every job, not just the first chunk", async () => {
    const { body } = await request("limit=all&offset=0");
    const result = body as { jobs: { id: string }[]; total: number };
    expect(result.total).toBe(120);
    expect(result.jobs).toHaveLength(120);
    expect(new Set(result.jobs.map((j) => j.id)).size).toBe(120);
    expect(mocks.order).toHaveBeenCalledWith("id", { ascending: false });
  });
  it("normalizes malformed pagination", () => {
    expect(payoutRange(new URLSearchParams("limit=999&offset=-5"))).toEqual({ limit: 50, offset: 0 });
  });
  it("keeps job history restricted to signed-in admins", async () => {
    expect((await request("limit=all", false)).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});
