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
