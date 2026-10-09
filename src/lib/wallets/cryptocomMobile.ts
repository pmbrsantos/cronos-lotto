// @ts-nocheck — ported verbatim from the original site's wallet adapters
import ultLogo from '@/assets/onchain-ult.webp.asset.json';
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
  'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0MCA0MCI+PGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiMwMDM4QkUiLz48cGF0aCBmaWxsPSIjZmZmIiBkPSJNMjAgOC41bDEwLjUgNi4xdjEyLjJMMjAgMzMuMSA5LjUgMjYuOFYxNC42TDIwIDguNXptMCAyLjFMMTEuMyAxNS43djkuNkwyMCAzMS4xbDguNy01LjhWMTUuN0wyMCAxMC42eiIvPjwvc3ZnPg==';

// Skip the Reown Cloud Explorer lookup: we already have static deep-link info
// for Crypto.com Onchain Wallet, so the explorer round-trip would only be a
// failure mode (if the wallet's listing isn't returned, the base implementation
// throws when reading `wcCloudInfo.mobile.native`).
class CryptocomWCClient extends WCClient {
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

class CryptocomChainWallet extends ChainWC {
  constructor(walletInfo: Wallet, chainInfo: ChainRecord) {
    super(walletInfo, chainInfo, CryptocomWCClient);
  }
}

export class CryptocomMobileWallet extends WCWallet {
  constructor(walletInfo: Wallet) {
    super(walletInfo, CryptocomChainWallet, CryptocomWCClient);
  }
}

export const cryptocomMobileInfo: Wallet = {
  name: 'cryptocom-mobile',
  prettyName: 'Ult App (Crypto.com Onchain)',
  logo: ultLogo.url,
  mode: 'wallet-connect',
  mobileDisabled: false,
  rejectMessage: { source: 'Request rejected' },
  downloads: [
    {
      device: 'mobile',
      os: 'android',
      link: 'https://play.google.com/store/apps/details?id=co.mona.android',
    },
    {
      device: 'mobile',
      os: 'ios',
      link: 'https://apps.apple.com/app/id1262148500',
    },
    { link: 'https://crypto.com/onchain-wallet' },
  ],
  walletconnect: {
    name: 'Crypto.com',
    // Required by the Wallet type. Not used at runtime because
    // CryptocomWCClient.initAppUrl() bypasses the Cloud Explorer lookup.
    projectId: 'cryptocom-onchain',
    encoding: 'base64',
    mobile: {
      native: {
        ios: 'cryptocom://',
        android: 'cryptocom://',
      },
      universal: 'https://wallet.crypto.com/',
    },
    formatNativeUrl: (_appUrl, wcUri, os, _name) => {
      const encoded = encodeURIComponent(wcUri);
      switch (os) {
        case 'android':
          return `intent://wc?uri=${encoded}#Intent;package=co.mona.android;scheme=cryptocom;end;`;
        case 'ios':
        default:
          return `cryptocom://wc?uri=${encoded}`;
      }
    },
    formatUniversalUrl: (appUrl, wcUri, _name) => {
      const encoded = encodeURIComponent(wcUri);
      const base = appUrl.replace(/\/$/, '');
      return `${base}/wc?uri=${encoded}`;
    },
  },
};

const cryptocomMobile = new CryptocomMobileWallet(cryptocomMobileInfo);

// Typed as any[] to match the cosmos-kit consumer (CosmosProvider): the
// @cosmjs/proto-signing version skew across cosmos-kit packages makes the
// MainWalletBase signature mismatch despite being runtime-compatible.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const wallets: any[] = [cryptocomMobile];
