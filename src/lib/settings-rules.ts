// Pure rules for what Admin may save in Settings and which hosts the server trusts.
import { PAYOUT_CEILING } from "./payout-plan";

const OFFICIAL_REST = "https://rest.mainnet.crypto.org";
const REST_HOSTS = new Set(["rest.mainnet.crypto.org"]);
const WALLET = /^cro1[0-9a-z]{38,58}$/;
const VALIDATOR = /^crocncl1[0-9a-z]{38,58}$/;
const SITE_HOSTS = new Set(["cronoslotto.com", "www.cronoslotto.com", "cronos-lotto.lovable.app"]);
const PREVIEW_HOST = /^[a-z-]*1a4224a3-5ef0-4792-8540-cb1b5fe240d4[a-z0-9.-]*\.lovable(project)?\.(app|com)$/;

/** Chain node the server talks to: the saved one only when it is an approved host. */
export function chainBase(url: unknown): string {
  try {
    const u = new URL(String(url ?? ""));
    if (u.protocol === "https:" && REST_HOSTS.has(u.host)) return u.origin;
  } catch { /* fall through */ }
  return OFFICIAL_REST;
}

/** Host shown in wallet sign-in messages: one of this app's own addresses, never a caller-chosen one. */
export function siteHost(header: string | null | undefined): string {
  const h = (header ?? "").split(",")[0]!.trim().toLowerCase();
  return SITE_HOSTS.has(h) || PREVIEW_HOST.test(h) || /^localhost(:\d+)?$/.test(h) ? h : "cronoslotto.com";
}

function amount(v: unknown, label: string, max: number, whole = false): number {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  if (!Number.isFinite(n) || n <= 0 || n > max || (whole && !Number.isInteger(n))) {
    throw new Error(`${label} must be ${whole ? "a whole number" : "a number"} above 0 and at most ${max.toLocaleString("en-US")}`);
  }
  return n;
}

function address(v: unknown, label: string, pattern: RegExp): string | null {
  if (v === "" || v == null) return null;
  if (typeof v !== "string" || !pattern.test(v.trim())) throw new Error(`${label} is not a valid address`);
  return v.trim();
}

/** Validated database columns for the plain Settings fields present in the request. Throws a readable message. */
export function settingsUpdates(b: Record<string, unknown>): Record<string, unknown> {
  const u: Record<string, unknown> = {};
  if ("ticketCost" in b) u["ticket_cost"] = amount(b["ticketCost"], "Ticket cost", 1_000_000, true);
  if ("minimumPrize" in b) u["minimum_prize"] = amount(b["minimumPrize"], "Minimum prize", 1000);
  if ("payoutMaxPerRun" in b) u["payout_max_per_run"] = amount(b["payoutMaxPerRun"], "Payout limit per run", PAYOUT_CEILING.perRun);
  if ("payoutMaxPerDay" in b) u["payout_max_per_day"] = amount(b["payoutMaxPerDay"], "Payout limit per day", PAYOUT_CEILING.perDay);
  if ("jackpotWalletAddress" in b) u["jackpot_wallet_address"] = address(b["jackpotWalletAddress"], "Jackpot wallet", WALLET);
  if ("hotWalletAddress" in b) u["hot_wallet_address"] = address(b["hotWalletAddress"], "Payout wallet", WALLET);
  if ("validatorAddress" in b) u["validator_address"] = address(b["validatorAddress"], "Validator", VALIDATOR);
  if ("validatorMoniker" in b) {
    const v = b["validatorMoniker"];
    if (v != null && typeof v !== "string") throw new Error("Validator name is not valid");
    u["validator_moniker"] = v ? v.trim().slice(0, 100) : null;
  }
  if ("chainRestUrl" in b) {
    const v = b["chainRestUrl"];
    if (v === "" || v == null) u["chain_rest_url"] = null;
    else if (chainBase(v) !== String(v).trim().replace(/\/$/, "")) throw new Error("Chain address must be the official https://rest.mainnet.crypto.org");
    else u["chain_rest_url"] = chainBase(v);
  }
  return u;
}

type AuthUser = { email_confirmed_at?: string | null; identities?: { provider: string }[] | null };

/** An existing account may be made an admin only when it is a confirmed Google-only account. */
export function canBecomeAdmin(u: AuthUser): boolean {
  return !!u.email_confirmed_at && !!u.identities?.length && u.identities.every((i) => i.provider === "google");
}

/** Whole-number page size and offset from a query string, clamped to safe bounds. */
export function pageRange(qs: URLSearchParams, fallback = 50, max = 500) {
  const raw = qs.get("limit"), l = raw == null || raw === "" ? fallback : Number(raw), o = Number(qs.get("offset") ?? 0);
  return { limit: Number.isFinite(l) ? Math.max(1, Math.min(max, Math.floor(l))) : fallback, offset: Number.isFinite(o) ? Math.max(0, Math.floor(o)) : 0 };
}

/** Constant-time string comparison for tokens and signatures. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
