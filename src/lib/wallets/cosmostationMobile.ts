// @ts-nocheck — ported verbatim from the original site's wallet adapters
import {
  State,
  type Wallet,
  type ChainRecord,
} from '@cosmos-kit/core';
import {
  ChainWC,
  WCClient,
  WCWallet,
} from '@cosmos-kit/walletconnect';

const ICON =
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiM3M0FERkYiLz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjAgMTBhMTAgMTAgMCAxIDAgMCAyMCAxMCAxMCAwIDAgMC0wLTIwem0wIDIuNWE3LjUgNy41IDAgMSAxIDAgMTUgNy41IDcuNSAwIDAgMS0wLTE1eiIvPjwvc3ZnPg==';

// Bypass the Reown Cloud Explorer lookup — we already know the deep-link
// format Cosmostation honours, and the explorer round-trip is the only thing
// that can fail (if Cosmostation isn't listed, the base WCClient throws when
// reading `wcCloudInfo.mobile.native`).
class CosmostationWCClient extends WCClient {
  async initAppUrl(): Promise<void> {
    this.appUrl.state = State.Pending;
    const wc = this.walletInfo.walletconnect;
    this.appUrl.data = {
      native: wc?.mobile?.native,
      universal: wc?.mobile?.universal,
    };
    this.appUrl.state = State.Done;
  }
}

class CosmostationChainWallet extends ChainWC {
  constructor(walletInfo: Wallet, chainInfo: ChainRecord) {
    super(walletInfo, chainInfo, CosmostationWCClient);
  }
}

export class CosmostationMobileWallet extends WCWallet {
  constructor(walletInfo: Wallet) {
    super(walletInfo, CosmostationChainWallet, CosmostationWCClient);
  }
}

// The upstream `@cosmos-kit/cosmostation-mobile` registry interpolates the raw
// `wcUri` into `cosmostation://wc?${wcUri}`. Because the wcUri already contains
// `?` and `&`, the resulting URL is unparseable, and Cosmostation's iOS handler
// falls back to opening the dApp in its in-app browser instead of completing
// the WalletConnect handshake. URL-encoding fixes the deep-link.
export const cosmostationMobileInfo: Wallet = {
  name: 'cosmostation-mobile',
  prettyName: 'Cosmostation Mobile',
  logo: ICON,
  mode: 'wallet-connect',
  mobileDisabled: () =>
    typeof window !== 'undefined' &&
    ('cosmostation' in window || /Cosmostation/i.test(navigator.userAgent)),
  rejectMessage: { source: 'Request rejected' },
  downloads: [
    {
      device: 'mobile',
      os: 'android',
      link: 'https://play.google.com/store/apps/details?id=wannabit.io.cosmostaion',
    },
    {
      device: 'mobile',
      os: 'ios',
      link: 'https://apps.apple.com/kr/app/cosmostation/id1459830339',
    },
    { link: 'https://cosmostation.io/wallet/#extension' },
  ],
  walletconnect: {
    name: 'Cosmostation',
    // Required by the Wallet type. Not used at runtime — CosmostationWCClient
    // skips the Cloud Explorer lookup.
    projectId: 'feb6ff1fb426db18110f5a80c7adbde846d0a7e96b2bc53af4b73aaf32552bea',
    encoding: 'base64',
    mobile: {
      native: {
        ios: 'cosmostation://',
        android: 'cosmostation://',
      },
    },
    formatNativeUrl: (_appUrl, wcUri, os, _name) => {
      const encoded = encodeURIComponent(wcUri);
      switch (os) {
        case 'android':
          return `intent://wc?${encoded}#Intent;package=wannabit.io.cosmostaion;scheme=cosmostation;end;`;
        case 'ios':
        default:
          return `cosmostation://wc?${encoded}`;
      }
    },
  },
};

const cosmostationMobile = new CosmostationMobileWallet(cosmostationMobileInfo);

// Typed as any[] to match the cosmos-kit consumer (CosmosProvider): the
// @cosmjs/proto-signing version skew across cosmos-kit packages makes the
// MainWalletBase signature mismatch despite being runtime-compatible.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const wallets: any[] = [cosmostationMobile];
