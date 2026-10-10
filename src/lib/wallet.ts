// Wallet sign-in against the existing CRO Lotto server (same signed messages as the original site).
// Desktop: Keplr / Crypto.com Onchain browser extensions. Phones: Ult App / Keplr Mobile via WalletConnect.
import { API_BASE } from "./api";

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
  return p;
}
const timeout = <T,>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("The wallet didn't respond. Open its window and try again.")), ms))]);

export async function connectExtension(kind: WalletKind) {
  const p = provider(kind);
  await timeout(p.enable(CHAIN_ID), 60000);
  return (await timeout(p.getKey(CHAIN_ID), 15000)).bech32Address;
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
    await timeout(p.enable(CHAIN_ID), 60000);
    s = await p.signArbitrary(CHAIN_ID, address, message);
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
  const r = await fetch(`${API_BASE}/wallet/prizes/${address}`);
  if (!r.ok) throw new Error("Lookup failed");
  return r.json();
}
