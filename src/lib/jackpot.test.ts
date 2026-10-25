// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from } }));
import { jackpotInfo } from "./lotto.server";

describe("Jackpot holdings", () => {
  beforeEach(() => {
    const settings = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: { jackpot_wallet_address: "cro1jackpot", chain_rest_url: "https://chain.example" }, error: null }) };
    mocks.from.mockReturnValue(settings);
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
  it("keeps the existing drawable pool unchanged when locked funds are excluded", async () => {
    expect(await jackpotInfo(false)).toMatchObject({ balance: "30", lockedBalance: "0" });
    expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining("/positions/"), expect.anything());
  });
});