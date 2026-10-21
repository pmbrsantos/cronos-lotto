// Minimal protobuf for the "direct" sign-in proof (browser + Worker safe).
// Builds/reads only the Cosmos messages the proof needs: TxBody, AuthInfo, SignDoc, MsgSend.
const enc = new TextEncoder();
const dec = new TextDecoder();

function varint(n: bigint): number[] {
  const out: number[] = [];
  while (n > 127n) { out.push(Number(n & 127n) | 128); n >>= 7n; }
  out.push(Number(n));
  return out;
}
const concat = (parts: (Uint8Array | number[])[]) => {
  const len = parts.reduce((t, p) => t + p.length, 0);
  const o = new Uint8Array(len);
  let i = 0;
  for (const p of parts) { o.set(p, i); i += p.length; }
  return o;
};
type F = Uint8Array | number[];
const bytesField = (n: number, b: Uint8Array): F => concat([varint(BigInt((n << 3) | 2)), varint(BigInt(b.length)), b]);
const strField = (n: number, s: string): F => (s ? bytesField(n, enc.encode(s)) : []);
const intField = (n: number, v: bigint): F => (v ? concat([varint(BigInt(n << 3)), varint(v)]) : []);
const msg = (...fields: F[]) => concat(fields);

const coin = (denom: string, amount: string) => msg(strField(1, denom), strField(2, amount));
const any = (typeUrl: string, value: Uint8Array) => msg(strField(1, typeUrl), bytesField(2, value));

export const MSG_SEND = "/cosmos.bank.v1beta1.MsgSend";
export const PROOF_TIMEOUT_HEIGHT = 1n;

export function proofBody(address: string, memo: string) {
  const send = msg(strField(1, address), strField(2, address), bytesField(3, coin("basecro", "1")));
  return msg(bytesField(1, any(MSG_SEND, send)), strField(2, memo), intField(3, PROOF_TIMEOUT_HEIGHT));
}

export function proofAuthInfo(pubKey: Uint8Array, sequence: bigint) {
  const pk = any("/cosmos.crypto.secp256k1.PubKey", msg(bytesField(1, pubKey)));
  const modeInfo = msg(bytesField(1, msg(intField(1, 1n)))); // single { mode: SIGN_MODE_DIRECT }
  const signer = msg(bytesField(1, pk), bytesField(2, modeInfo), intField(3, sequence));
  const fee = msg(bytesField(1, coin("basecro", "5000")), intField(2, 200000n));
  return msg(bytesField(1, signer), bytesField(2, fee));
}

export function signDocBytes(body: Uint8Array, authInfo: Uint8Array, chainId: string, accountNumber: bigint) {
  return msg(bytesField(1, body), bytesField(2, authInfo), strField(3, chainId), intField(4, accountNumber));
}

// ---------- reader ----------
type Field = { n: number; wire: number; int?: bigint; bytes?: Uint8Array };
export function readFields(b: Uint8Array): Field[] {
  const out: Field[] = [];
  let i = 0;
  const rv = () => {
    let r = 0n, s = 0n;
    for (;;) {
      if (i >= b.length) throw new Error("truncated");
      const x = b[i++]!;
      r |= BigInt(x & 127) << s;
      if (!(x & 128)) return r;
      s += 7n;
    }
  };
  while (i < b.length) {
    const key = rv();
    const n = Number(key >> 3n), wire = Number(key & 7n);
    if (wire === 0) out.push({ n, wire, int: rv() });
    else if (wire === 2) {
      const len = Number(rv());
      if (i + len > b.length) throw new Error("truncated");
      out.push({ n, wire, bytes: b.slice(i, i + len) });
      i += len;
    } else throw new Error("unsupported wire type");
  }
  return out;
}
export const str = (f?: Field) => (f?.bytes ? dec.decode(f.bytes) : "");

// ---------- real payment transactions ----------
export function sendMsg(from: string, to: string, basecro: string) {
  return any(MSG_SEND, msg(strField(1, from), strField(2, to), bytesField(3, coin("basecro", basecro))));
}
export function txBody(msgs: Uint8Array[], memo: string) {
  return msg(...msgs.map((m) => bytesField(1, m)), strField(2, memo));
}
export function txAuthInfo(pubKey: Uint8Array, sequence: bigint, feeBasecro: bigint, gas: bigint) {
  const pk = any("/cosmos.crypto.secp256k1.PubKey", msg(bytesField(1, pubKey)));
  const modeInfo = msg(bytesField(1, msg(intField(1, 1n))));
  const signer = msg(bytesField(1, pk), bytesField(2, modeInfo), intField(3, sequence));
  const fee = msg(bytesField(1, coin("basecro", feeBasecro.toString())), intField(2, gas));
  return msg(bytesField(1, signer), bytesField(2, fee));
}
export function txRaw(body: Uint8Array, authInfo: Uint8Array, signature: Uint8Array) {
  return msg(bytesField(1, body), bytesField(2, authInfo), bytesField(3, signature));
}
