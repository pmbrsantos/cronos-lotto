import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import ultLogo from "@/assets/wallets/ult-app.png.asset.json";
import onchainLogo from "@/assets/wallets/onchain.png.asset.json";
import keplrLogo from "@/assets/wallets/keplr.png.asset.json";
import { availableExtensions, type WalletKind } from "@/lib/wallet";
import type { PhoneApp } from "@/lib/walletconnect";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onExtension: (k: WalletKind) => void;
  onPhoneApp: (a: PhoneApp) => void;
  qrUri: string | null;
  waiting: PhoneApp | null;
};

const btn = "flex min-h-12 w-full items-center gap-3 rounded-xl border bg-secondary px-4 py-3 text-left text-sm font-medium hover:border-primary";

export function WalletDialog({ open, onOpenChange, onExtension, onPhoneApp, qrUri, waiting }: Props) {
  const [mobile, setMobile] = useState(false);
  const [exts, setExts] = useState<WalletKind[]>([]);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const m = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    setMobile(m);
    setExts(m ? [] : availableExtensions());
  }, [open]);
  useEffect(() => {
    if (!qrUri || mobile) return setQr(null);
    import("qrcode").then((q) => q.toDataURL(qrUri, { margin: 1, width: 280 }).then(setQr));
  }, [qrUri, mobile]);
  const label = waiting === "ult" ? "Ult App" : "Keplr Mobile";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Connect a wallet</DialogTitle>
          <DialogDescription>Signing in is free and never moves any CRO.</DialogDescription>
        </DialogHeader>
        {waiting ? (
          <div className="space-y-4 text-center">
            {qr ? (
              <>
                <img src={qr} alt="Connection QR code" className="mx-auto rounded-xl bg-foreground p-2" width={280} height={280} />
                <p className="text-sm text-muted-foreground">Scan with {label} on your phone, then approve.</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{qrUri ? `Approve the connection in ${label}, then come back here.` : "Preparing connection…"}</p>
            )}
            {mobile && qrUri && (
              <a href={`${waiting === "keplr" ? "keplrwallet://wcV2" : "dfw://wc"}?uri=${encodeURIComponent(qrUri)}`}
                className="bg-gold flex w-full items-center justify-center gap-2 rounded-xl py-3 font-semibold text-primary-foreground">
                Open {label}
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {exts.map((k) => (
              <button key={k} className={btn} onClick={() => onExtension(k)}>
                <img src={k === "leap" ? onchainLogo.url : keplrLogo.url} alt="" className="h-8 w-8 shrink-0 rounded-md" />
                {k === "leap" ? "Crypto.com Onchain Extension" : "Keplr"}
              </button>
            ))}
            {exts.includes("leap") && (
              <p className="text-xs text-muted-foreground">
                Crypto.com Onchain Extension signs in with a sign-in proof shaped like a transfer to your own wallet. It is never sent to the network, so no CRO moves and no fee is charged.
              </p>
            )}
            <button className={btn} onClick={() => onPhoneApp("ult")}>
              <img src={ultLogo.url} alt="" className="h-8 w-8 shrink-0 rounded-md" /> Ult App {mobile ? "" : "(scan QR)"}
            </button>
            <button className={btn} onClick={() => onPhoneApp("keplr")}>
              <img src={keplrLogo.url} alt="" className="h-8 w-8 shrink-0 rounded-md" /> Keplr Mobile {mobile ? "" : "(scan QR)"}
            </button>
            {!mobile && !exts.length && <p className="text-xs text-muted-foreground">No wallet extension found in this browser — use your phone instead.</p>}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
