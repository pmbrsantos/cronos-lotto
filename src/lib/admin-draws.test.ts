// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn(), range: vi.fn(), select: vi.fn(), order: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { auth: { getUser: mocks.getUser }, from: mocks.from } }));
import { handle } from "./lotto.server";

describe("Admin draw history pagination", () => {
  const history = Array.from({ length: 224 }, (_, i) => ({
    id: String(i), draw_number: 224 - i, winning_numbers: "01-02-03-04-05-06",
    prize_pool: 100, executed_at: i === 223 ? "2022-07-14T21:00:00Z" : "2026-10-22T21:00:00Z",
  }));
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin", app_metadata: { providers: ["google"] } } } });
    const role = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true, role: "ADMIN" }, error: null }) };
    const draws = { select: mocks.select, order: mocks.order, range: mocks.range };
    mocks.select.mockReturnValue(draws);
    mocks.order.mockReturnValue(draws);
    mocks.range.mockImplementation((start, end) => Promise.resolve({ data: history.slice(start, end + 1), count: history.length, error: null }));
    mocks.from.mockImplementation(table => table === "user_roles" ? role : draws);
  });
  const request = (query: string, authenticated = true) => handle({ method: "GET", path: "/api/admin/draws", query: new URLSearchParams(query), headers: new Headers(authenticated ? { authorization: "Bearer test-token" } : {}), body: null });

  it("reaches every migrated draw beyond the first 100, including 2022", async () => {
    const pages = await Promise.all([0, 100, 200].map(offset => request(`limit=100&offset=${offset}`)));
    const bodies = pages.map(result => result.body as { draws: { id: string; executedAt: string }[]; total: number });
    expect(bodies.map(body => body.draws.length)).toEqual([100, 100, 24]);
    expect(bodies.map(body => body.total)).toEqual([224, 224, 224]);
    expect(new Set(bodies.flatMap(body => body.draws.map(draw => draw.id))).size).toBe(224);
    expect(bodies[2]?.draws.at(-1)?.executedAt).toBe("2022-07-14T21:00:00Z");
    expect(mocks.order).toHaveBeenCalledWith("draw_number", { ascending: false });
  });
  it("normalizes invalid ranges", async () => {
    await request("limit=NaN&offset=-50");
    expect(mocks.range).toHaveBeenCalledWith(0, 99);
    await request("limit=9999&offset=100.9");
    expect(mocks.range).toHaveBeenCalledWith(100, 599);
  });
  it("keeps history restricted to signed-in admins", async () => {
    expect((await request("limit=100&offset=200", false)).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});