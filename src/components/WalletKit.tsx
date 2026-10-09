// Browser-only: loaded lazily. Same wallet set as the original site (desktop extensions + mobile via WalletConnect).
// Browser globals (Buffer etc.) are loaded by the caller before this module — see routes/prizes.tsx.
import { memo, useEffect, useRef } from "react";
import { ChainProvider, useChain } from "@cosmos-kit/react";
import { chains, assetLists } from "chain-registry";
import { wallets as keplr } from "@cosmos-kit/keplr";
import { wallets as cdc } from "@cosmos-kit/cdcwallet";
import { wallets as cdcMobile } from "@/lib/wallets/cryptocomMobile";
// @ts-ignore -- CSS side-effect import without type declarations
import "@interchain-ui/react/styles";
import { setBridge } from "@/lib/wallet";

const WC_PROJECT_ID = "6732ae1c5c8a8dcfdf2d111e0c4825a9"; // public WalletConnect id
const snake = (s: string) => s.replace(/[A-Z]/g, (l) => `_${l.toLowerCase()}`);
const toKit = (c: any) => {
  const o: any = {};
  for (const k of Object.keys(c)) o[snake(k)] = c[k];
  return { ...o, chain_name: c.chainName ?? c.chain_name, chain_id: c.chainId ?? c.chain_id, bech32_prefix: c.bech32Prefix ?? c.bech32_prefix, network_type: c.networkType ?? c.network_type, pretty_name: c.prettyName ?? c.pretty_name };
};
const isCro = (x: any) => (x.chainName ?? x.chain_name) === "cryptoorgchain";
const kitChains = (chains as any[]).filter(isCro).map(toKit);
const kitAssets = (assetLists as any[]).filter(isCro).map((a) => ({ ...a, chain_name: a.chainName ?? a.chain_name }));
const rename = (list: any[], name: string) => list.map((w) => { if (w.walletInfo) w.walletInfo.prettyName = name; return w; });
// Phones and tablets can't use browser extensions, so they only get the app-based wallets.
const ua = navigator.userAgent;
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
const all: any[] = [
  ...keplr,
  ...rename(cdc, "Crypto.com Onchain Extension"),
  ...rename(cdcMobile, "Ult App"),
];
const wallets: any[] = isMobile ? all.filter((w) => w.walletInfo?.mode !== "extension") : all;

function Bridge() {
  const chain = useChain("cryptoorgchain");
  const ref = useRef(chain);
  ref.current = chain;
  useEffect(() => {
    setBridge({
      address: chain.address as string | undefined as any,
      status: chain.status,
      openView: () => ref.current.openView(),
      disconnect: () => ref.current.disconnect(),
      // Same plain sign-message request as the original site, for every wallet.
      signArbitrary: (signer, data) => (ref.current as any).signArbitrary(signer, data),
    });
  }, [chain.address, chain.status]);
  return null;
}

const signerOptions: any = { preferredSignType: () => "amino" };
const walletConnectOptions = {
  signClient: {
    projectId: WC_PROJECT_ID,
    relayUrl: "wss://relay.walletconnect.org",
    metadata: { name: "CRO Lotto", description: "CRO Lotto — Cronos lottery", url: window.location.origin, icons: [] as string[] },
  },
};
const endpointOptions = { isLazy: true, endpoints: { cryptoorgchain: { rpc: ["https://rpc.mainnet.crypto.org"], rest: ["https://rest.mainnet.crypto.org"] } } };

function WalletKit() {
  return (
    <ChainProvider chains={kitChains} assetLists={kitAssets} wallets={wallets} throwErrors={false} allowedIframeParentOrigins={[]}
      signerOptions={signerOptions} walletConnectOptions={walletConnectOptions} endpointOptions={endpointOptions}>
      <Bridge />
    </ChainProvider>
  );
}
export default memo(WalletKit);
