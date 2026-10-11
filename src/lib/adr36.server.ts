// Wallet signature checks, Worker-safe (no Buffer).
// - ADR-36 (Keplr signArbitrary / WalletConnect): plain-message sign-in.
// - Amino "sign-in proof": a never-broadcast self-send carrying the message in its memo, for
//   extensions that can't confirm ADR-36 (Crypto.com Onchain). Built so the chain always rejects it.
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { ripemd160 } from "@noble/hashes/ripemd160";
import { base64, bech32 } from "@scure/base";

const utf8 = (s: string) => new TextEncoder().encode(s);

function addressOf(prefix: string, pub: Uint8Array) {
  return bech32.encode(prefix, bech32.toWords(ripemd160(sha256(pub))));
}

// cosmjs serializeSignDoc: keys sorted recursively, then <>& escaped.
function sorted(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sorted);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, sorted(o[k])]));
  }
  return v;
}
const serialize = (doc: unknown) =>
  utf8(JSON.stringify(sorted(doc)).replace(/&/g, "\\u0026").replace(/</g, "\\u003c").replace(/>/g, "\\u003e"));

function verifySig(doc: unknown, pub: Uint8Array, sigB64: string) {
  const sig = base64.decode(sigB64);
  return secp256k1.verify(sig.slice(0, 64), sha256(serialize(doc)), pub, { lowS: false });
}

export function verifyAdr36(prefix: string, signer: string, message: string, pubKeyB64: string, sigB64: string): boolean {
  try {
    const pub = base64.decode(pubKeyB64);
    if (addressOf(prefix, pub) !== signer) return false;
    const doc = {
      account_number: "0",
      chain_id: "",
      fee: { amount: [], gas: "0" },
      memo: "",
      msgs: [{ type: "sign/MsgSignData", value: { data: base64.encode(utf8(message)), signer } }],
      sequence: "0",
    };
    return verifySig(doc, pub, sigB64);
  } catch {
    return false;
  }
}

export const PROOF_CHAIN_ID = "crypto-org-chain-mainnet-1";

/** Checks the sign-in proof's exact shape, then its signature. */
export function verifyAminoProof(prefix: string, signer: string, message: string, pubKeyB64: string, sigB64: string, doc: any): boolean {
  try {
    const pub = base64.decode(pubKeyB64);
    if (addressOf(prefix, pub) !== signer) return false;
    if (!doc || typeof doc !== "object") return false;
    const keys = Object.keys(doc).sort().join(",");
    if (keys !== "account_number,chain_id,fee,memo,msgs,sequence") return false;
    if (doc.chain_id !== PROOF_CHAIN_ID || doc.account_number !== "0" || doc.sequence !== "0") return false;
    if (doc.memo !== message) return false;
    if (!doc.fee || typeof doc.fee !== "object" || !Array.isArray(doc.fee.amount)) return false;
    if (!Array.isArray(doc.msgs) || doc.msgs.length !== 1) return false;
    const m = doc.msgs[0];
    if (m?.type !== "cosmos-sdk/MsgSend") return false;
    const v = m.value ?? {};
    if (v.from_address !== signer || v.to_address !== signer) return false;
    if (!Array.isArray(v.amount) || v.amount.length !== 1 || v.amount[0]?.denom !== "basecro" || v.amount[0]?.amount !== "1") return false;
    return verifySig(doc, pub, sigB64);
  } catch {
    return false;
  }
}
