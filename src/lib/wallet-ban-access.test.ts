// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), getUser: vi.fn(), verify: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc, auth: { getUser: mocks.getUser } } }));
vi.mock("./adr36.server", () => ({ verifyAdr36: mocks.verify, verifyAminoProof: mocks.verify, verifyDirectProof: mocks.verify, verifyDirectAsAmino: mocks.verify }));
import { BLOCKED_WALLETS, handle } from "./lotto.server";

const allowed = "cro1" + "a".repeat(38);
const banned = "cro1" + "b".repeat(38);
const fixedBan = [...BLOCKED_WALLETS][0] ?? "";
const testKey = "wallet-ban-regression-test-only";
const proof = { nonce: "test-nonce", message: "test-message", signature: "test-signature", pubKey: { value: "test-public-key" } };
let insertedVisits: Record<string, unknown>[];
let banChecks: string[];
let challengeAddress: string;
let challengePurpose: "login" | "claim";

function request(method: string, path: string, body: unknown = {}) {
  return handle({ method, path, body, query: new URLSearchParams(), headers: new Headers() });
}

async function token(address: string) {
  const expiry = Date.now() + 60_000;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(testKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${address}|${expiry}`));
  return `${expiry}.${[...new Uint8Array(signature)].map(b => b.toString(16).padStart(2, "0")).join("")}`;
}

beforeEach(() => {
  vi.clearAllMocks();
  process.env["WALLET_SESSION_SECRET"] = testKey;
  insertedVisits = [];
  banChecks = [];
  challengeAddress = allowed;
  challengePurpose = "login";
  mocks.verify.mockReturnValue(true);
  mocks.rpc.mockResolvedValue({ data: testKey, error: null });
  mocks.from.mockImplementation((table: string) => {
    let columns = "", address = "", used = false;
    const result = () => {
      if (table === "wallets") {
        if (columns === "is_banned") { banChecks.push(address); return { data: { is_banned: address === banned }, error: null }; }
        return { data: null, error: null };
      }
      if (table === "wallet_challenges") return { data: used ? [{ nonce: proof.nonce }] : { ...proof, address: challengeAddress, purpose: challengePurpose, expires_at: new Date(Date.now() + 60_000).toISOString(), used_at: null }, error: null };
      return { data: null, error: null };
    };
    const builder = {
      select: vi.fn((value: string) => { columns = value; return builder; }),
      eq: vi.fn((field: string, value: string) => { if (field === "address") address = value; return builder; }),
      update: vi.fn(() => { used = true; return builder; }),
      insert: vi.fn((row: Record<string, unknown>) => { if (table === "visits") insertedVisits.push(row); return builder; }),
      is: vi.fn().mockReturnThis(), gt: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn(async () => result()),
      then: (resolve: (value: unknown) => unknown) => Promise.resolve(result()).then(resolve),
    };
    return builder;
  });
});

describe("private wallet ban state", () => {
  it.each(["GET", "POST", "PUT", "DELETE"])("%s unknown wallet and tracking paths never read bans", async method => {
    for (const prefix of ["wallet", "visit", "visits", "track"]) {
      const results = [];
      for (const address of [allowed, banned, fixedBan]) results.push(await request(method, `/${prefix}/unknown/${address}`, { address }));
      expect(results).toEqual([results[0], results[0], results[0]]);
      expect(results[0]?.status).toBe(401);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each(["prizes", "tickets", "refresh-delegation"])("%s rejects unauthenticated callers before reading bans", async action => {
    for (const address of [allowed, banned, fixedBan]) {
      expect((await request("POST", `/wallet/${action}/${address}`)).status).toBe(401);
      expect((await request("POST", `/wallet/${action}/${address}`, { walletToken: "invalid" })).status).toBe(401);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each(["prizes", "tickets", "refresh-delegation"])("%s still refuses banned owners with valid sessions", async action => {
    for (const address of [banned, fixedBan]) expect((await request("POST", `/wallet/${action}/${address}`, { walletToken: await token(address) })).status).toBe(403);
    expect(banChecks).toEqual([banned]);
  });

  it("a valid token for another wallet cannot reveal the target's ban", async () => {
    expect((await request("POST", `/wallet/prizes/${banned}`, { walletToken: await token(allowed) })).status).toBe(401);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("verified allowed owners can still read their prizes", async () => {
    const result = await request("POST", `/wallet/prizes/${allowed}`, { walletToken: await token(allowed) });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ recentPrizes: [], total: 0 });
    expect(banChecks).toEqual([allowed]);
  });

  it.each(["login", "claim"] as const)("%s verifies signatures before checking bans and still blocks banned owners", async purpose => {
    challengePurpose = purpose;
    for (const address of [banned, fixedBan]) {
      challengeAddress = address;
      const path = purpose === "login" ? "/wallet/authenticate" : `/wallet/claim/${address}`;
      mocks.verify.mockReturnValue(false);
      expect((await request("POST", path, { ...proof, address })).status).toBe(401);
      expect(banChecks).toEqual([]);
      mocks.verify.mockReturnValue(true);
      expect((await request("POST", path, { ...proof, address })).status).toBe(403);
      expect(mocks.from.mock.calls.some(([table]) => table === "prizes")).toBe(false);
      banChecks = [];
    }
  });

  it.each(["authenticate", "claim"])("%s without a signature never checks bans", async action => {
    for (const address of [allowed, banned, fixedBan]) {
      const path = action === "claim" ? `/wallet/claim/${address}` : "/wallet/authenticate";
      expect((await request("POST", path, { address })).status).toBe(400);
    }
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("challenges are issued equally for allowed and banned wallets", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json({}));
    try {
      for (const address of [allowed, banned, fixedBan]) {
        const result = await request("POST", "/wallet/challenge", { address, purpose: "login" });
        expect(result.status).toBe(200);
        expect(result.body).toMatchObject({ nonce: expect.any(String), message: expect.stringContaining(address) });
      }
      expect(banChecks).toEqual([]);
      expect(mocks.from.mock.calls.some(([table]) => table === "wallets")).toBe(false);
    } finally { fetchMock.mockRestore(); }
  });

  it("anonymous visits cannot probe bans or associate an unverified wallet", async () => {
    for (const address of [allowed, banned, fixedBan]) expect(await request("POST", "/visit", { visitorId: "test-visitor", address })).toEqual({ status: 200, body: { success: true } });
    expect(insertedVisits.map(row => row["address"])).toEqual([null, null, null]);
    expect(banChecks).toEqual([]);
  });

  it("verified visits retain allowed addresses and silently exclude banned owners", async () => {
    for (const address of [allowed, banned, fixedBan]) expect(await request("POST", "/visit", { visitorId: "test-visitor", address, walletToken: await token(address) })).toEqual({ status: 200, body: { success: true } });
    expect(insertedVisits.map(row => row["address"])).toEqual([allowed]);
    expect(banChecks).toEqual([allowed, banned]);
  });
});