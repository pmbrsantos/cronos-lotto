// ADR-36 (Keplr signArbitrary) signature check, Worker-safe (no Buffer).
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { ripemd160 } from "@noble/hashes/ripemd160";
import { base64, bech32 } from "@scure/base";

const utf8 = (s: string) => new TextEncoder().encode(s);

export function verifyAdr36(prefix: string, signer: string, message: string, pubKeyB64: string, sigB64: string): boolean {
  try {
    const pub = base64.decode(pubKeyB64);
    const sig = base64.decode(sigB64);
    const addr = bech32.encode(prefix, bech32.toWords(ripemd160(sha256(pub))));
    if (addr !== signer) return false;
    // Amino sign doc with keys sorted, as Keplr serializes it.
    const doc = JSON.stringify({
      account_number: "0",
      chain_id: "",
      fee: { amount: [], gas: "0" },
      memo: "",
      msgs: [{ type: "sign/MsgSignData", value: { data: base64.encode(utf8(message)), signer } }],
      sequence: "0",
    });
    return secp256k1.verify(sig.slice(0, 64), sha256(utf8(doc)), pub, { lowS: false });
  } catch {
    return false;
  }
}
