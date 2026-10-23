// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DEFAULT_PARTICIPANT_FILTER, filterParticipants, participantStatus } from "./participant-status";

describe("participant status", () => {
  it("marks a zero-CRO wallet inactive", () => {
    expect(participantStatus({ stakeAmount: "0", isBanned: false })).toBe("Inactive");
  });
  it("reactivates a returning wallet when refreshed stake is positive", () => {
    const wallet = { stakeAmount: "0" };
    wallet.stakeAmount = "200";
    expect(participantStatus(wallet)).toBe("Active");
  });
  it("preserves bans regardless of stake", () => {
    expect(participantStatus({ stakeAmount: "200", isBanned: true })).toBe("Banned");
    expect(participantStatus({ stakeAmount: "0", isBanned: true })).toBe("Banned");
  });
  it("shows only active participants by default without deleting other records", () => {
    const wallets = [{ stakeAmount: "200" }, { stakeAmount: "0" }, { stakeAmount: "200", isBanned: true }];
    expect(DEFAULT_PARTICIPANT_FILTER).toBe("Active");
    expect(filterParticipants(wallets, DEFAULT_PARTICIPANT_FILTER)).toEqual([wallets[0]]);
    expect(filterParticipants(wallets, "Inactive")).toEqual([wallets[1]]);
    expect(filterParticipants(wallets, "Banned")).toEqual([wallets[2]]);
    expect(filterParticipants(wallets, "All")).toEqual(wallets);
    expect(wallets).toHaveLength(3);
  });
});