// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock("./payout.server", () => ({ botInfo: vi.fn(async () => ({ address: null, balance: "0" })) }));
import { jackpotInfo, runDraw } from "./lotto.server";

describe("Jackpot holdings", () => {
  beforeEach(() => {
    const settings = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: { jackpot_wallet_address: "cro1jackpot", chain_rest_url: "https://chain.example" }, error: null }) };
    mocks.from.mockReturnValue(settings);
    mocks.rpc.mockResolvedValue({ data: { drawNumber: 2492 }, error: null });
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      const data = url.includes("/balances/") ? { balances: [{ denom: "basecro", amount: "1000000000" }] }
        : url.includes("/delegations/") ? { delegation_responses: [{ balance: { amount: "2000000000" } }] }
        : { positions: [
          { owner: "cro1jackpot", validator: "one", amount: "10000000000" },
          { owner: "cro1jackpot", validator: "two", amount: "20000000000" },
          { owner: "cro1jackpot", validator: "one", amount: "40000000000" },
          { owner: "cro1other", validator: "one", amount: "90000000000" },
        ], pagination: { next_key: null } };
      return { ok: true, json: async () => data };
    }));
  });
  it("includes all owned tier-locked CRO alongside liquid and ordinary stake", async () => {
    expect(await jackpotInfo()).toMatchObject({ balance: "730", liquidBalance: "10", stakedBalance: "20", lockedBalance: "700" });
  });
  it("includes tier-locked jackpot CRO in the pool submitted for new draws", async () => {
    const job = { id: "job" };
    const builder = { insert: vi.fn().mockReturnThis(), select: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: job, error: null }), update: vi.fn().mockReturnThis(), eq: vi.fn().mockResolvedValue({ data: null, error: null }) };
    const settingsBuilder = mocks.from.getMockImplementation();
    mocks.from.mockImplementation((table: string) => table === "sync_jobs" ? builder : settingsBuilder?.(table));
    await runDraw();
    expect(mocks.rpc).toHaveBeenCalledWith("lotto_run_draw", expect.objectContaining({ pool: 730 }));
  });
});