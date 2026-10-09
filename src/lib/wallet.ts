// Wallet sign-in against the existing CRO Lotto server (same signed messages as the original site).
// The wallet picker (Keplr, Crypto.com Onchain / Ult App — desktop and mobile) lives in components/WalletKit.
import { API_BASE } from "./api";

const KEY = "crolotto:wallet";

type Sig = { signature: string; pub_key: { type: string; value: string } };
export type Bridge = {
  address?: string;
  status: string;
  openView: () => void;
  disconnect: () => Promise<void>;
  signArbitrary: (signer: string, data: string) => Promise<Sig>;
};
let bridge: Bridge | null = null;
const listeners = new Set<() => void>();
export const setBridge = (b: Bridge) => { bridge = b; listeners.forEach((l) => l()); };
export const getBridge = () => bridge;
export const subscribeBridge = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export type WalletSession = { address: string; stakeAmount: string; isEligible: boolean };
export const loadSession = (): WalletSession | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
};
export const clearSession = () => localStorage.removeItem(KEY);

async function post(path: string, body: unknown) {
  const r = await fetch(API_BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(typeof j.details === "string" ? j.details : j.error || `Request failed (${r.status})`);
  return j;
}

async function sign(address: string, message: string) {
  if (!bridge) throw new Error("Wallet is still loading, please try again.");
  const s = await bridge.signArbitrary(address, message);
  return { address, message, signature: s.signature, pubKey: s.pub_key };
}

export async function authenticate(address: string): Promise<WalletSession> {
  const s = await sign(address, `Sign this message to authenticate with CRO Lotto.\n\nWallet: ${address}\nTimestamp: ${Date.now()}`);
  const r = await post("/wallet/authenticate", s);
  const session = { address, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export async function claimAll(address: string) {
  const s = await sign(address, `Claim all prizes for wallet ${address}\nTimestamp: ${Date.now()}`);
  return post(`/wallet/claim/${address}`, { signature: s.signature, message: s.message, pubKey: s.pubKey });
}

export async function refreshStake(address: string): Promise<WalletSession> {
  const r = await post(`/wallet/refresh-delegation/${address}`, {});
  const session = { address, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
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
