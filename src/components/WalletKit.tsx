// Browser-only: loaded lazily. Same wallet set as the original site (desktop extensions + mobile via WalletConnect).
import "@/lib/wallets/polyfill";
import { memo, useEffect, useRef } from "react";
import { ChainProvider, useChain } from "@cosmos-kit/react";
import { chains, assetLists } from "chain-registry";
import { wallets as keplr } from "@cosmos-kit/keplr";
import { wallets as cosmostation } from "@cosmos-kit/cosmostation";
import { wallets as cdc } from "@cosmos-kit/cdcwallet";
import { wallets as cdcMobile } from "@/lib/wallets/cryptocomMobile";
import { wallets as cosmostationMobile } from "@/lib/wallets/cosmostationMobile";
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
const wallets: any[] = [
  ...keplr,
  ...(cosmostation as any[]).filter((w) => w?.walletInfo?.name !== "cosmostation-mobile"),
  ...cosmostationMobile,
  ...cdc,
  ...cdcMobile,
];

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
      signArbitrary: (signer, data) => (ref.current.signArbitrary as any)(signer, data),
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
    <ChainProvider chains={kitChains} assetLists={kitAssets} wallets={wallets} throwErrors={false}
      signerOptions={signerOptions} walletConnectOptions={walletConnectOptions} endpointOptions={endpointOptions}>
      <Bridge />
    </ChainProvider>
  );
}
export default memo(WalletKit);
