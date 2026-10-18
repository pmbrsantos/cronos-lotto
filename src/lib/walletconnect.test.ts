// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aminoProofDoc } from "./wallet-proof";
import { verifyAdr36, verifyAminoProof } from "./adr36.server";
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { ripemd160 } from "@noble/hashes/ripemd160";
import { base64, bech32 } from "@scure/base";

const mocks = vi.hoisted(() => ({ request: vi.fn(), off: vi.fn(), on: vi.fn(), init: vi.fn() }));
vi.mock("./wallets/polyfill", () => ({}));
vi.mock("@walletconnect/sign-client", () => ({ SignClient: { init: async (options: unknown) => { mocks.init(options); return ({
  on: vi.fn(), session: { keys: ["test-topic"], getAll: () => [] },
  connect: async () => ({ uri: "wc:test", approval: async () => ({ topic: "test-topic", namespaces: { cosmos: { accounts: [`cosmos:crypto-org-chain-mainnet-1:${address}`] } } }) }),
  request: mocks.request,
  core: { relayer: { connected: true, on: mocks.on, off: mocks.off } },
}); } } }));

// Ephemeral test key only; never used on chain.
const key = new Uint8Array(32).fill(7);
const pub = secp256k1.getPublicKey(key, true);
const address = bech32.encode("cro", bech32.toWords(ripemd160(sha256(pub))));
const message = "CRO Lotto sign-in · localhost · code TEST";
const sorted = (x: any): any => Array.isArray(x) ? x.map(sorted) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sorted(x[k])])) : x;
const signatureFor = (doc: unknown) => ({
  signature: base64.encode(secp256k1.sign(sha256(new TextEncoder().encode(JSON.stringify(sorted(doc)))), key).toCompactRawBytes()),
  pub_key: { type: "tendermint/PubKeySecp256k1", value: base64.encode(pub) },
});

describe("WalletConnect signing", () => {
  beforeEach(() => {
    vi.stubGlobal("window", { location: { origin: "http://localhost:8080" } });
    vi.stubGlobal("localStorage", { getItem: vi.fn() });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ projectId: "a".repeat(32) }) }));
    mocks.request.mockReset();
    mocks.off.mockClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("signs Ult's Ledger-compatible proof and verifies the exact returned document", async () => {
    localStorage.getItem = () => "ult";
    mocks.request.mockImplementation(async ({ request }) => ({ signed: request.params.signDoc, signature: signatureFor(request.params.signDoc) }));
    const wc = await import("./walletconnect");
    await wc.connectWc(() => {});
    expect(mocks.init).toHaveBeenCalledWith(expect.objectContaining({ projectId: "a".repeat(32) }));
    const result = await wc.signWc(address, message);
    expect(result.scheme).toBe("amino-proof");
    expect(result.signed).toEqual(aminoProofDoc(address, message));
    expect(verifyAminoProof("cro", address, message, result.signature.pub_key.value, result.signature.signature, result.signed)).toBe(true);
    expect(verifyAminoProof("cro", address, message + "changed", result.signature.pub_key.value, result.signature.signature, result.signed)).toBe(false);
    expect(mocks.request).toHaveBeenCalledTimes(1);
    expect(mocks.off).toHaveBeenCalledWith("relayer_publish", expect.any(Function));
  });

  it("keeps Keplr's existing ADR-36 signature valid", async () => {
    localStorage.getItem = () => "keplr";
    mocks.request.mockImplementation(async ({ request }) => ({ signature: signatureFor(request.params.signDoc) }));
    const wc = await import("./walletconnect");
    await wc.connectWc(() => {});
    const result = await wc.signWc(address, message);
    expect(result.scheme).toBeUndefined();
    expect(verifyAdr36("cro", address, message, result.signature.pub_key.value, result.signature.signature)).toBe(true);
  });

  it("rejects a signed proof sending funds to another address", () => {
    const doc = aminoProofDoc(address, message);
    const send = doc.msgs[0];
    if (!send) throw new Error("Test proof is missing its message");
    send.value.to_address = "cro1wrongrecipient";
    const sig = signatureFor(doc);
    expect(verifyAminoProof("cro", address, message, sig.pub_key.value, sig.signature, doc)).toBe(false);
  });

  it("uses the requested proof when Ult omits the signed document", async () => {
    localStorage.getItem = () => "ult";
    mocks.request.mockImplementation(async ({ request }) => ({ signature: signatureFor(request.params.signDoc) }));
    const wc = await import("./walletconnect");
    await wc.connectWc(() => {});
    const result = await wc.signWc(address, message);
    expect(verifyAminoProof("cro", address, message, result.signature.pub_key.value, result.signature.signature, result.signed)).toBe(true);
  });
});