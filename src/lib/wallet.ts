// Keplr wallet sign-in against the existing CRO Lotto server (same signed messages as the original site).
import { API_BASE } from "./api";

export const CHAIN_ID = "crypto-org-chain-mainnet-1";
const KEY = "crolotto:wallet";

type Keplr = {
  enable(id: string): Promise<void>;
  getKey(id: string): Promise<{ bech32Address: string }>;
  signArbitrary(id: string, signer: string, data: string): Promise<{ signature: string; pub_key: { type: string; value: string } }>;
};
const keplr = () => (typeof window === "undefined" ? undefined : (window as unknown as { keplr?: Keplr }).keplr);
export const hasKeplr = () => !!keplr();

export type WalletSession = { address: string; stakeAmount: string; isEligible: boolean };
export const loadSession = (): WalletSession | null => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; }
};
export const clearSession = () => localStorage.removeItem(KEY);

async function post(path: string, body: unknown) {
  const r = await fetch(API_BASE + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.details && typeof j.details === "string" ? j.details : j.error || `Request failed (${r.status})`);
  return j;
}

async function sign(message: string) {
  const k = keplr();
  if (!k) throw new Error("Keplr wallet not found. Install Keplr, or open this page in the Keplr app's browser.");
  await k.enable(CHAIN_ID);
  const { bech32Address: address } = await k.getKey(CHAIN_ID);
  const s = await k.signArbitrary(CHAIN_ID, address, message.replace("{address}", address));
  return { address, message: message.replace("{address}", address), signature: s.signature, pubKey: s.pub_key };
}

export async function connectWallet(): Promise<WalletSession> {
  const s = await sign(`Sign this message to authenticate with CRO Lotto.\n\nWallet: {address}\nTimestamp: ${Date.now()}`);
  const r = await post("/wallet/authenticate", s);
  const session = { address: s.address, stakeAmount: String(r.stakeAmount ?? "0"), isEligible: !!r.isEligible };
  localStorage.setItem(KEY, JSON.stringify(session));
  return session;
}

export async function claimAll(address: string) {
  const s = await sign(`Claim all prizes for wallet {address}\nTimestamp: ${Date.now()}`);
  if (s.address !== address) throw new Error("Keplr is on a different account than the one signed in.");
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
