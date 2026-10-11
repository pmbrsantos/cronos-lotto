// Wallet signature checks, Worker-safe (no Buffer).
// - ADR-36 (Keplr signArbitrary / WalletConnect): plain-message sign-in.
// - Amino "sign-in proof": a never-broadcast self-send carrying the message in its memo, for
//   extensions that can't confirm ADR-36 (Crypto.com Onchain). Built so the chain always rejects it.
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { ripemd160 } from "@noble/hashes/ripemd160";
import { base64, bech32 } from "@scure/base";
import { MSG_SEND, PROOF_TIMEOUT_HEIGHT, readFields, signDocBytes, str } from "./proto";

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

/** "Direct" sign-in proof: same content as the amino proof, plus timeout_height 1 so the chain rejects it. */
export function verifyDirectProof(prefix: string, signer: string, message: string, pubKeyB64: string, sigB64: string,
  bodyB64: string, authInfoB64: string, accountNumber: string): boolean {
  try {
    const pub = base64.decode(pubKeyB64);
    if (addressOf(prefix, pub) !== signer) return false;
    const body = base64.decode(bodyB64), authInfo = base64.decode(authInfoB64);
    const f = readFields(body);
    if (f.some((x) => x.n !== 1 && x.n !== 2 && x.n !== 3)) return false;
    const msgsF = f.filter((x) => x.n === 1), memoF = f.filter((x) => x.n === 2), toF = f.filter((x) => x.n === 3);
    if (msgsF.length !== 1 || memoF.length !== 1 || toF.length !== 1) return false;
    if (str(memoF[0]) !== message || toF[0]!.int !== PROOF_TIMEOUT_HEIGHT) return false;
    const a = readFields(msgsF[0]!.bytes!);
    if (a.length !== 2 || str(a.find((x) => x.n === 1)) !== MSG_SEND) return false;
    const s = readFields(a.find((x) => x.n === 2)!.bytes!);
    if (s.length !== 3 || str(s.find((x) => x.n === 1)) !== signer || str(s.find((x) => x.n === 2)) !== signer) return false;
    const c = readFields(s.find((x) => x.n === 3)!.bytes!);
    if (c.length !== 2 || str(c.find((x) => x.n === 1)) !== "basecro" || str(c.find((x) => x.n === 2)) !== "1") return false;
    const doc = signDocBytes(body, authInfo, PROOF_CHAIN_ID, BigInt(accountNumber || "0"));
    return secp256k1.verify(base64.decode(sigB64).slice(0, 64), sha256(doc), pub, { lowS: false });
  } catch {
    return false;
  }
}

/** Ledger fallback: a "direct" request the extension signed as amino instead. Same proof content. */
export function verifyDirectAsAmino(prefix: string, signer: string, message: string, pubKeyB64: string, sigB64: string,
  accountNumber: string, sequence: string): boolean {
  try {
    const pub = base64.decode(pubKeyB64);
    if (addressOf(prefix, pub) !== signer) return false;
    const msgs = [{ type: "cosmos-sdk/MsgSend", value: { from_address: signer, to_address: signer, amount: [{ denom: "basecro", amount: "1" }] } }];
    const fee = { amount: [{ denom: "basecro", amount: "5000" }], gas: "200000" };
    for (const [a, s] of [[accountNumber, sequence], ["0", "0"]]) {
      for (const extra of [{}, { timeout_height: "1" }]) {
        const doc = { account_number: a, chain_id: PROOF_CHAIN_ID, fee, memo: message, msgs, sequence: s, ...extra };
        if (verifySig(doc, pub, sigB64)) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}
