// @vitest-environment node
import { describe, expect, it } from "vitest";
import { canBecomeAdmin, chainBase, pageRange, safeEqual, settingsUpdates, siteHost } from "./settings-rules";
import { CHAIN_ID, PAYOUT_CEILING, payoutLimits } from "./payout-plan";

const wallet = "cro1xmannxgcr6szlg9uh66mxxxxs80d0ae4rr9eus";

describe("settings an admin may save", () => {
  it("accepts the values in use today", () => {
    expect(settingsUpdates({ ticketCost: 200, minimumPrize: 5, payoutMaxPerRun: 300, payoutMaxPerDay: 1000, hotWalletAddress: wallet,
      validatorAddress: "crocncl1s078nr9kp4ulsxgnsasnr3k6zg5q9erps348eg", chainRestUrl: "https://rest.mainnet.crypto.org" }))
      .toEqual({ ticket_cost: 200, minimum_prize: 5, payout_max_per_run: 300, payout_max_per_day: 1000, hot_wallet_address: wallet,
        validator_address: "crocncl1s078nr9kp4ulsxgnsasnr3k6zg5q9erps348eg", chain_rest_url: "https://rest.mainnet.crypto.org" });
  });
  it.each([0, -5, 1.5, 1_000_001, "abc", "", null])("refuses ticket cost %s", (v) => expect(() => settingsUpdates({ ticketCost: v })).toThrow());
  it.each([0, -1, 1000.01, "x"])("refuses minimum prize %s", (v) => expect(() => settingsUpdates({ minimumPrize: v })).toThrow());
  it("keeps the minimum prize at 1,000 CRO or less", () => expect(settingsUpdates({ minimumPrize: 1000 })).toEqual({ minimum_prize: 1000 }));
  it("refuses payout limits above the fixed ceiling of 2,000 per run and 5,000 per day", () => {
    expect(PAYOUT_CEILING).toEqual({ perRun: 2000, perDay: 5000 });
    expect(settingsUpdates({ payoutMaxPerRun: 2000, payoutMaxPerDay: 5000 })).toEqual({ payout_max_per_run: 2000, payout_max_per_day: 5000 });
    expect(() => settingsUpdates({ payoutMaxPerRun: 2000.01 })).toThrow();
    expect(() => settingsUpdates({ payoutMaxPerDay: 5001 })).toThrow();
    expect(() => settingsUpdates({ payoutMaxPerRun: 0 })).toThrow();
  });
  it("refuses malformed wallet and validator addresses", () => {
    expect(() => settingsUpdates({ hotWalletAddress: "cosmos1abc" })).toThrow();
    expect(() => settingsUpdates({ jackpotWalletAddress: wallet + "!" })).toThrow();
    expect(() => settingsUpdates({ validatorAddress: wallet })).toThrow();
  });
  it("accepts only the official chain address", () => {
    for (const url of ["https://evil.example", "http://rest.mainnet.crypto.org", "https://rest.mainnet.crypto.org.evil.example", "https://rest.mainnet.crypto.org/proxy"])
      expect(() => settingsUpdates({ chainRestUrl: url })).toThrow();
  });
  it("ignores fields that are not settings", () => expect(settingsUpdates({ payment_bot_mnemonic_enc: "x", id: "y" })).toEqual({}));
});

describe("payment bot limits", () => {
  it("never pays above the ceiling even if the database holds a larger limit", () => expect(payoutLimits(1e9, 1e9)).toEqual({ perRun: 2000, perDay: 5000 }));
  it("keeps saved limits below the ceiling", () => expect(payoutLimits(300, 1000)).toEqual({ perRun: 300, perDay: 1000 }));
  it("falls back to 300 / 1,000 for missing or invalid limits", () => {
    expect(payoutLimits(null, undefined)).toEqual({ perRun: 300, perDay: 1000 });
    expect(payoutLimits("abc", -1)).toEqual({ perRun: 300, perDay: 1000 });
  });
  it("signs only for the Crypto.org mainnet", () => expect(CHAIN_ID).toBe("crypto-org-chain-mainnet-1"));
  it("talks only to the official chain node", () => {
    expect(chainBase("https://evil.example")).toBe("https://rest.mainnet.crypto.org");
    expect(chainBase(null)).toBe("https://rest.mainnet.crypto.org");
    expect(chainBase("https://rest.mainnet.crypto.org/")).toBe("https://rest.mainnet.crypto.org");
  });
});

describe("admin pre-registration", () => {
  const at = "2026-01-01T00:00:00Z";
  it("allows a confirmed Google-only account", () => expect(canBecomeAdmin({ email_confirmed_at: at, identities: [{ provider: "google" }] })).toBe(true));
  it("refuses password, mixed, unconfirmed and identity-less accounts", () => {
    expect(canBecomeAdmin({ email_confirmed_at: at, identities: [{ provider: "email" }] })).toBe(false);
    expect(canBecomeAdmin({ email_confirmed_at: at, identities: [{ provider: "email" }, { provider: "google" }] })).toBe(false);
    expect(canBecomeAdmin({ email_confirmed_at: null, identities: [{ provider: "google" }] })).toBe(false);
    expect(canBecomeAdmin({ email_confirmed_at: at, identities: [] })).toBe(false);
    expect(canBecomeAdmin({ email_confirmed_at: at })).toBe(false);
  });
});

describe("request input", () => {
  const range = (qs: string, f?: number, m?: number) => pageRange(new URLSearchParams(qs), f, m);
  it("clamps page size and offset to safe whole numbers", () => {
    expect(range("limit=-5&offset=-3", 20, 100)).toEqual({ limit: 1, offset: 0 });
    expect(range("limit=abc&offset=xyz", 20, 100)).toEqual({ limit: 20, offset: 0 });
    expect(range("limit=99999&offset=7.9", 20, 100)).toEqual({ limit: 100, offset: 7 });
    expect(range("", 20, 100)).toEqual({ limit: 20, offset: 0 });
  });
  it("shows only this app's own address in sign-in messages", () => {
    expect(siteHost("evil.example")).toBe("cronoslotto.com");
    expect(siteHost(null)).toBe("cronoslotto.com");
    expect(siteHost("www.cronoslotto.com")).toBe("www.cronoslotto.com");
    expect(siteHost("cronos-lotto.lovable.app")).toBe("cronos-lotto.lovable.app");
    expect(siteHost("id-preview--1a4224a3-5ef0-4792-8540-cb1b5fe240d4.lovable.app")).toBe("id-preview--1a4224a3-5ef0-4792-8540-cb1b5fe240d4.lovable.app");
    expect(siteHost("other-project.lovable.app")).toBe("cronoslotto.com");
  });
  it("compares tokens exactly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
});
