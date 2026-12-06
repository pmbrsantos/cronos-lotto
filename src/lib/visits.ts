// Anonymous visit tracking for the admin Statistics page: once per tab session, plus once per signed-in wallet.
const VID = "cro-lotto:visitor";

function platform() {
  const ua = navigator.userAgent;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone;
  if (document.referrer.startsWith("android-app://") || /; wv\)/.test(ua)) return "Android App";
  if (/CROLottoiOS|CROStakingiOS/.test(ua) || (/iPhone|iPad/.test(ua) && (window as any).webkit?.messageHandlers)) return "iOS App";
  if (standalone) return "Installed PWA";
  return "Browser";
}

export function trackVisit(address?: string) {
  try {
    const key = "cro-lotto:tracked:" + (address ?? "anon");
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    let id = localStorage.getItem(VID);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(VID, id); }
    const session = JSON.parse(localStorage.getItem("crolotto:wallet") ?? "null");
    const walletToken = session?.address === address ? session?.walletToken : undefined;
    fetch("/api/public/lotto/visit", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: id, address, walletToken, platform: platform() }), keepalive: true }).catch(() => {});
  } catch { /* tracking is best-effort */ }
}
