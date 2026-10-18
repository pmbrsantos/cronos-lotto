// Browser-only WalletConnect (Reown) bridge for Ult App and Keplr Mobile.
// Same approach as the staking dashboard: cosmos namespace + cosmos_signAmino, direct app deep links.
import appLogo from "@/assets/cro-lotto-wallet-logo.png.asset.json";
import { aminoProofDoc } from "./wallet-proof";

export const CHAIN_ID = "crypto-org-chain-mainnet-1";
const WC_CHAIN = `cosmos:${CHAIN_ID}`;
export type PhoneApp = "ult" | "keplr";

type SignClientT = Awaited<ReturnType<typeof import("@walletconnect/sign-client").SignClient.init>>;
type Sig = { signature: string; pub_key: { type: string; value: string } };

let clientPromise: Promise<SignClientT> | null = null;
let topic: string | null = null;

async function client() {
  if (!clientPromise) {
    clientPromise = (async () => {
      await import("./wallets/polyfill");
      const { SignClient } = await import("@walletconnect/sign-client");
      const response = await fetch("/api/public/lotto/config/walletconnect", { cache: "no-store" });
      if (!response.ok) throw new Error("Wallet connection settings are unavailable. Please try again.");
      const config: { projectId?: string } = await response.json();
      if (!config.projectId || !/^[0-9a-fA-F]{32}$/.test(config.projectId)) throw new Error("Wallet connections are not configured.");
      const c = await SignClient.init({
        projectId: config.projectId,
        metadata: {
          name: "CRO Lotto",
          description: "CRO Lotto — Cronos lottery",
          url: window.location.origin,
          icons: [new URL(appLogo.url, window.location.origin).href],
        },
      });
      c.on("session_delete", ({ topic: t }) => { if (t === topic) topic = null; });
      return c;
    })().catch((e) => { clientPromise = null; throw e; });
  }
  return clientPromise;
}

const addressFrom = (accounts?: string[]) => accounts?.find((a) => a.includes(CHAIN_ID))?.split(":").pop() ?? null;

async function restore(address: string) {
  const c = await client();
  const s = c.session.getAll().reverse().find((x) => addressFrom(x.namespaces["cosmos"]?.accounts) === address);
  if (s) topic = s.topic;
  return !!s;
}

/** Starts pairing; onUri gets the wc: link (QR on desktop, app link on phones). Resolves with the address. */
export async function connectWc(onUri: (uri: string) => void): Promise<string> {
  const c = await client();
  const { uri, approval } = await c.connect({
    optionalNamespaces: {
      cosmos: { chains: [WC_CHAIN], methods: ["cosmos_signAmino", "cosmos_signDirect", "cosmos_getAccounts"], events: ["chainChanged", "accountsChanged"] },
    },
  });
  if (uri) onUri(uri);
  const session = await approval();
  const a = addressFrom(session.namespaces["cosmos"]?.accounts);
  if (!a) throw new Error("No Cronos address was returned by the wallet.");
  topic = session.topic;
  return a;
}

export async function disconnectWc() {
  topic = null;
  try {
    const c = await client();
    for (const s of c.session.getAll()) {
      await c.disconnect({ topic: s.topic, reason: { code: 6000, message: "User disconnected" } }).catch(() => {});
    }
  } catch { /* unavailable */ }
}

export function walletDeepLink(app: PhoneApp, uri: string) {
  const enc = encodeURIComponent(uri);
  return app === "keplr" ? `keplrwallet://wcV2?uri=${enc}` : `dfw://wc?uri=${enc}`;
}

const APP_KEY = "crolotto:wcApp";
export const setWcApp = (a: PhoneApp) => { try { localStorage.setItem(APP_KEY, a); } catch { /* blocked */ } };
export const isMobileDevice = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
function openWalletApp() {
  if (!isMobileDevice()) return;
  const app = localStorage.getItem(APP_KEY);
  if (app) window.location.href = app === "keplr" ? "keplrwallet://wcV2" : "dfw://wc";
}

async function ensureRelay(c: SignClientT) {
  const r = c.core.relayer;
  if (r.connected) return;
  try { await r.restartTransport(); } catch { await r.transportOpen().catch(() => undefined); }
}
if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && clientPromise) clientPromise.then(ensureRelay).catch(() => undefined);
  });
}

const toB64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

/** Ult uses the Ledger-compatible amino proof; Keplr retains plain-message ADR-36. */
export async function signWc(address: string, data: string): Promise<{ signature: Sig; scheme?: "amino-proof"; signed?: unknown }> {
  const c = await client();
  await ensureRelay(c);
  if (!topic || !c.session.keys.includes(topic)) {
    if (!(await restore(address))) throw new Error("The wallet session expired. Please disconnect and connect your wallet again.");
  }
  const activeTopic = topic;
  if (!activeTopic) throw new Error("The wallet session expired. Please reconnect your wallet.");
  const isUlt = localStorage.getItem(APP_KEY) === "ult";
  const signDoc = isUlt ? aminoProofDoc(address, data) : {
    chain_id: "", account_number: "0", sequence: "0",
    fee: { gas: "0", amount: [] },
    msgs: [{ type: "sign/MsgSignData", value: { signer: address, data: toB64(data) } }],
    memo: "",
  };
  let fired = false;
  const sent = () => { if (fired) return; fired = true; c.core.relayer.off("relayer_publish", sent); openWalletApp(); };
  c.core.relayer.on("relayer_publish", sent);
  const timer = setTimeout(sent, 3500);
  try {
    const res = await c.request<{ signature: Sig; signed?: unknown }>({ topic: activeTopic, chainId: WC_CHAIN, request: { method: "cosmos_signAmino", params: { signerAddress: address, signDoc } } });
    if (!res.signature?.signature || !res.signature.pub_key?.value) throw new Error("The wallet didn't return a complete signature. Please try again.");
    return isUlt
      ? { signature: res.signature, scheme: "amino-proof", signed: res.signed ?? signDoc }
      : { signature: res.signature };
  } finally {
    clearTimeout(timer);
    c.core.relayer.off("relayer_publish", sent);
  }
}
