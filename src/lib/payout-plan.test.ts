// @vitest-environment node
import { describe, expect, it } from "vitest";
import { PAYOUT_MEMO, MAX_PRIZES_PER_RUN, planPayout } from "./payout-plan";

const items = (n: number, amount = 5) => Array.from({ length: n }, (_, i) => ({ prize_id: String(i), address: "cro1x", amount }));

describe("payment bot rules", () => {
  it("uses the CRO Lotto memo", () => expect(PAYOUT_MEMO).toBe("CRO Lotto - prize payment"));
  it("pays at most 50 prizes per run", () => {
    expect(MAX_PRIZES_PER_RUN).toBe(50);
    expect(planPayout(items(70), 10n ** 15n).batch.length).toBe(50);
  });
  it("pays nothing when the balance can't cover prizes plus fee", () => {
    const r = planPayout(items(2), 10n * 10n ** 8n); // exactly 10 CRO, no room for fee
    expect(r.ok).toBe(false);
    expect(r.reason).toBe("INSUFFICIENT_BALANCE");
  });
  it("pays when the balance covers prizes plus fee", () => {
    const r = planPayout(items(2), 11n * 10n ** 8n);
    expect(r.ok).toBe(true);
    expect(r.total).toBe(10n * 10n ** 8n);
  });
});

import { overLimit, unexplainedDrop } from "./payout-plan";
describe("payout safety limits", () => {
  it("stops a run above the per-run limit", () => expect(overLimit(301, 0, 300, 1000)).not.toBeNull());
  it("stops a run that would pass the daily limit", () => expect(overLimit(100, 950, 300, 1000)).not.toBeNull());
  it("allows a run within both limits", () => expect(overLimit(100, 800, 300, 1000)).toBeNull());
});
describe("unexplained balance drop", () => {
  const prev = { status: "NOTHING_TO_PAY", balance_before: 700, total_amount: 0, fee_basecro: 0, signer_address: "cro1a" };
  it("flags CRO that left without a logged run", () => expect(unexplainedDrop(prev, "cro1a", 32.25)).toBe(667.75));
  it("explains a paid run's prizes and fee", () => expect(unexplainedDrop({ ...prev, status: "PAID", total_amount: 39.31, fee_basecro: 10000 }, "cro1a", 660.6899)).toBe(0));
  it("ignores deposits", () => expect(unexplainedDrop(prev, "cro1a", 900)).toBe(0));
  it("ignores a changed wallet", () => expect(unexplainedDrop(prev, "cro1b", 1)).toBe(0));
});

import { groupByAddress } from "./payout-plan";
describe("one payment per wallet", () => {
  const mixed = [
    { prize_id: "1", address: "cro1a", amount: 5 }, { prize_id: "2", address: "cro1b", amount: 9.2 },
    { prize_id: "3", address: "cro1a", amount: 5 }, { prize_id: "4", address: "cro1a", amount: 5 },
  ];
  it("sums each wallet's prizes into one payment", () => {
    const g = groupByAddress(mixed);
    expect(g.length).toBe(2);
    expect(g[0]).toEqual({ address: "cro1a", total: 15n * 10n ** 8n, prizeIds: ["1", "3", "4"] });
    expect(g[1]?.total).toBe(920_000_000n);
  });
  it("charges one transaction fee per wallet", () => {
    const r = planPayout(mixed, 10n ** 12n);
    expect(r.fee).toBe(r.txFee * 2n);
  });
});
