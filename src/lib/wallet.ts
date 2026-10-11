// Wallet sign-in against the CRO Lotto server (same signed messages as the original site).
// Desktop: Keplr / Crypto.com Onchain browser extensions. Phones: Ult App / Keplr Mobile via WalletConnect.
import { API_BASE } from "./api";
import { lottoGet } from "./lotto.functions";

const KEY = "crolotto:wallet";
const CHAIN_ID = "crypto-org-chain-mainnet-1";

type Sig = { signature: string; pub_key: { type: string; value: string } };
type Injected = {
  enable: (chainId: string) => Promise<void>;
  getKey: (chainId: string) => Promise<{ bech32Address: string }>;
  signArbitrary: (chainId: string, signer: string, data: string) => Promise<Sig>;
};
export type WalletKind = "keplr" | "leap" | "wc";

export function availableExtensions(): WalletKind[] {
  if (typeof window === "undefined") return [];
  const w = window as unknown as { keplr?: Injected; leap?: Injected };
  const l: WalletKind[] = [];
  if (w.leap) l.push("leap"); // Crypto.com Onchain extension
  if (w.keplr) l.push("keplr");
  return l;
}
function provider(kind: WalletKind): Injected {
  const w = window as unknown as { keplr?: Injected; leap?: Injected };
  const p = kind === "leap" ? w.leap : w.keplr;
  if (!p) throw new Error(`${kind === "leap" ? "Crypto.com Onchain" : "Keplr"} extension not found in this browser.`);
  // Same sign options the original site's wallet library set: without disableBalanceCheck the
  // Crypto.com Onchain extension greys out Confirm on the sign-in request.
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

export type WalletSession = { address: string; stakeAmount: string; isEligible: boolean; kind?: WalletKind };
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

async function sign(kind: WalletKind, address: string, message: string) {
  let s: Sig;
  if (kind === "wc") s = await (await import("./walletconnect")).signArbitraryWc(address, message);
  else {
    const p = provider(kind);
    if (!enabled.has(kind)) { await timeout(p.enable(CHAIN_ID), 60000); enabled.add(kind); }
    const amino = (p as unknown as { signAmino?: (c: string, s: string, d: unknown, o?: unknown) => Promise<{ signature: Sig }> }).signAmino;
    if (kind === "leap" && amino) {
      // The Crypto.com Onchain extension shows signArbitrary as an empty, unconfirmable screen.
      // Send the same ADR-36 sign-in document as a regular signing request instead — identical signature.
      const doc = {
        chain_id: "", account_number: "0", sequence: "0",
        fee: { gas: "0", amount: [] },
        msgs: [{ type: "sign/MsgSignData", value: { signer: address, data: btoa(String.fromCharCode(...new TextEncoder().encode(message))) } }],
        memo: "",
      };
      s = (await amino.call(p, CHAIN_ID, address, doc, { preferNoSetFee: true, preferNoSetMemo: true, disableBalanceCheck: true })).signature;
    } else s = await p.signArbitrary(CHAIN_ID, address, message);
  }
  return { address, message, signature: s.signature, pubKey: s.pub_key };
}

export async function authenticate(kind: WalletKind, address: string): Promise<WalletSession> {
  const s = await sign(kind, address, `Sign this message to authenticate with CRO Lotto.\n\nWallet: ${address}\nTimestamp: ${Date.now()}`);
  const r = await post("/wallet/authenticate", s);
  const session = { address, kind, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export async function claimAll(session: WalletSession) {
  const s = await sign(session.kind ?? "keplr", session.address, `Claim all prizes for wallet ${session.address}\nTimestamp: ${Date.now()}`);
  return post(`/wallet/claim/${session.address}`, { signature: s.signature, message: s.message, pubKey: s.pubKey });
}

export async function refreshStake(session: WalletSession): Promise<WalletSession> {
  const r = await post(`/wallet/refresh-delegation/${session.address}`, {});
  const next = { ...session, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(next));
  return next;
}

export type WalletPrizes = {
  stats: { totalPrizes: number; totalWon: string; totalClaimed: string; pendingCount: number; pendingAmount: string; expiringCount: number };
  recentPrizes: { id: string; tierName: string; matchCount: number; amount: string; status: string; expiresAt: string; createdAt: string }[];
};
export async function getWalletPrizes(address: string): Promise<WalletPrizes> {
  return lottoGet({ data: { path: `/wallet/prizes/${address}` } });
}
