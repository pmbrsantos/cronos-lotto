import { describe, expect, it } from "vitest";
import { mergeStakes } from "./tier-stakes";

const V = "crocncl1ours";
const del = (a: string, amt: string, v = V) => ({ delegation: { delegator_address: a, validator_address: v }, balance: { amount: amt } });

describe("mergeStakes", () => {
  it("credits locked CRO to the owner and drops the internal holder address", () => {
    const r = mergeStakes([del("cro1alice", "10000000000"), del("cro1hold", "40000000000")], [{ owner: "cro1alice", validator: V, amount: "40000000000", delegator_address: "cro1hold" }], V);
    expect(r).toEqual([{ address: "cro1alice", amount: 500 }]);
  });
  it("ignores positions on other validators", () => {
    const r = mergeStakes([], [{ owner: "cro1bob", validator: "crocncl1other", amount: "40000000000", delegator_address: "cro1x" }], V);
    expect(r).toEqual([]);
  });
  it("counts an owner with only locked CRO", () => {
    expect(mergeStakes([], [{ owner: "cro1c", validator: V, amount: "20000000000" }], V)).toEqual([{ address: "cro1c", amount: 200 }]);
  });
});
