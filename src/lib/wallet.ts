// Wallet sign-in against the CRO Lotto server (same signed messages as the original site).
// Desktop: Keplr / Crypto.com Onchain browser extensions. Phones: Ult App / Keplr Mobile via WalletConnect.
import { API_BASE } from "./api";
import { aminoProofDoc } from "./wallet-proof";

const KEY = "crolotto:wallet";
const CHAIN_ID = "crypto-org-chain-mainnet-1";

type Sig = { signature: string; pub_key: { type: string; value: string } };
type Injected = {
  enable: (chainId: string) => Promise<void>;
  getKey: (chainId: string) => Promise<{ bech32Address: string; pubKey?: unknown }>;
  signArbitrary: (chainId: string, signer: string, data: string) => Promise<Sig>;
  signAmino?: (chainId: string, signer: string, doc: unknown, opts?: unknown) => Promise<{ signed: unknown; signature: Sig }>;
  signDirect?: (chainId: string, signer: string, doc: unknown, opts?: unknown) =>
    Promise<{ signed?: { bodyBytes?: unknown; authInfoBytes?: unknown }; signature: Sig }>;
};
export type WalletKind = "keplr" | "leap" | "wc";

type Win = { keplr?: Injected; leap?: Injected; cdc_wallet?: { cosmos?: Injected } };
// Crypto.com Onchain extension: its own provider (what the old site's wallet library used),
// falling back to the Leap-compatible one on older versions.
const cdc = (w: Win) => w.cdc_wallet?.cosmos ?? w.leap;

export function availableExtensions(): WalletKind[] {
  if (typeof window === "undefined") return [];
  const w = window as unknown as Win;
  const l: WalletKind[] = [];
  if (cdc(w)) l.push("leap"); // Crypto.com Onchain extension
  if (w.keplr) l.push("keplr");
  return l;
}
function provider(kind: WalletKind): Injected {
  const w = window as unknown as Win;
  const p = kind === "leap" ? cdc(w) : w.keplr;
  if (!p) throw new Error(`${kind === "leap" ? "Crypto.com Onchain" : "Keplr"} extension not found in this browser.`);
  // Same sign options the original site's wallet library set.
  try {
    (p as unknown as { defaultOptions: unknown }).defaultOptions = {
      sign: { preferNoSetFee: true, preferNoSetMemo: true, disableBalanceCheck: true },
    };
  } catch { /* read-only provider */ }
  return p;
}
const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("The wallet didn't respond. Open its window and try again.")), ms))]);
const enabled = new Set<WalletKind>();

export async function connectExtension(kind: WalletKind) {
  const p = provider(kind);
  await timeout(p.enable(CHAIN_ID), 60000);
  enabled.add(kind);
  const addr = (await timeout(p.getKey(CHAIN_ID), 15000)).bech32Address;
  // Let the connect popup fully close before the sign popup opens (the extension otherwise
  // renders the second window without a working Confirm button).
  await new Promise((r) => setTimeout(r, 600));
  return addr;
}

export type WalletSession = { address: string; stakeAmount: string; isEligible: boolean; kind?: WalletKind; walletToken?: string | undefined };
export const loadSession = (): WalletSession | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
};
export const clearSession = () => {
  const s = loadSession();
  localStorage.removeItem(KEY);
  if (s?.kind === "wc") import("./walletconnect").then((w) => w.disconnectWc());
};

async function post(path: string, body: unknown) {
  const r = await fetch(API_BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.details === "string" ? j.details : j.error || `Request failed (${r.status})`);
  return j;
}

const toBytes = (x: unknown): Uint8Array | null =>
  x instanceof Uint8Array ? x : x && typeof x === "object" ? Uint8Array.from(Object.values(x as Record<string, number>)) : null;

async function sign(kind: WalletKind, address: string, purpose: "login" | "claim") {
  const { nonce, message, accountNumber, sequence } = await post("/wallet/challenge", { address, purpose });
  let s: Sig;
  let extra: Record<string, unknown> = {};
  if (kind === "wc") {
    const r = await (await import("./walletconnect")).signWc(address, message);
    s = r.signature;
    if (r.scheme === "amino-proof") extra = { scheme: r.scheme, signed: r.signed };
  }
  else {
    const p = provider(kind);
    if (!enabled.has(kind)) { await timeout(p.enable(CHAIN_ID), 60000); enabled.add(kind); }
    let format = "message";
    try {
      if (kind === "leap" && p.signAmino) {
        // Amino first: Ledger devices can only sign this format.
        format = "amino";
        const r = await p.signAmino(CHAIN_ID, address, aminoProofDoc(address, message), { preferNoSetFee: true, preferNoSetMemo: true, disableBalanceCheck: true });
        s = r.signature;
        extra = { scheme: "amino-proof", signed: r.signed };
      } else if (kind === "leap" && p.signDirect) {
        // Same "direct" signing the staking dashboard uses, with real account details.
        // timeout_height 1 means the network can never accept it.
        format = "direct";
        const { proofBody, proofAuthInfo } = await import("./proto");
        const key = await p.getKey(CHAIN_ID);
        const pub = toBytes(key.pubKey);
        if (!pub) throw new Error("The wallet didn't share its public key.");
        const bodyBytes = proofBody(address, message);
        const authInfoBytes = proofAuthInfo(pub, BigInt(sequence ?? "0"));
        const r = await p.signDirect(CHAIN_ID, address, { bodyBytes, authInfoBytes, chainId: CHAIN_ID, accountNumber: BigInt(accountNumber ?? "0") },
          { preferNoSetFee: true, preferNoSetMemo: true, disableBalanceCheck: true });
        const { base64 } = await import("@scure/base");
        s = r.signature;
        extra = {
          scheme: "direct-proof",
          bodyBytes: base64.encode(toBytes(r.signed?.bodyBytes) ?? bodyBytes),
          authInfoBytes: base64.encode(toBytes(r.signed?.authInfoBytes) ?? authInfoBytes),
        };
      } else {
        s = await p.signArbitrary(CHAIN_ID, address, message);
      }
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      throw new Error(`The wallet didn't sign: ${m || "request rejected or closed"} (Details: ${format} signing)`);
    }
  }
  return { address, nonce, message, signature: s.signature, pubKey: s.pub_key, ...extra };
}

export async function authenticate(kind: WalletKind, address: string): Promise<WalletSession> {
  const s = await sign(kind, address, "login");
  const r = await post("/wallet/authenticate", s);
  const session = { address, kind, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible, walletToken: r.walletToken as string | undefined };
  localStorage.setItem(KEY, JSON.stringify(session));
  import("./visits").then((v) => v.trackVisit(address));
  return session;
}

export async function claimAll(session: WalletSession) {
  const s = await sign(session.kind ?? "keplr", session.address, "claim");
  return post(`/wallet/claim/${session.address}`, s);
}

export async function refreshStake(session: WalletSession): Promise<WalletSession> {
  const r = await post(`/wallet/refresh-delegation/${session.address}`, { walletToken: session.walletToken });
  const next = { ...session, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export type WalletPrizes = {
  stats: { totalPrizes: number; totalWon: string; totalClaimed: string; pendingCount: number; pendingAmount: string; expiringCount: number };
  recentPrizes: { id: string; tierName: string; matchCount: number; amount: string; status: string; txHash?: string | null; paidAt?: string | null; expiresAt: string; createdAt: string }[];
  total: number;
};
export async function getWalletPrizes(session: WalletSession, page = 1, size = 25): Promise<WalletPrizes> {
  return post(`/wallet/prizes/${session.address}`, { walletToken: session.walletToken, limit: size, offset: (page - 1) * size });
}
export type WalletTicket = { id: string; numbers: string; type: string; createdAt: string };
export async function getWalletTickets(session: WalletSession, page = 1, size = 50): Promise<{ tickets: WalletTicket[]; total: number }> {
  return post(`/wallet/tickets/${session.address}`, { walletToken: session.walletToken, limit: size, offset: (page - 1) * size });
}
