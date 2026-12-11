import { walletRange } from "./wallet-pages";
// CRO Lotto server logic (ported from the original Hono server). Runs on the Worker only.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { verifyAdr36, verifyAminoProof, verifyDirectProof, verifyDirectAsAmino } from "./adr36.server";
import { maskedConnections, connectionUpdates } from "./connection-settings";
import { canBecomeAdmin, chainBase, pageRange, safeEqual, settingsUpdates, siteHost } from "./settings-rules";
import { payoutRange } from "./payout-pagination";
import { lockedBalance } from "./tier-stakes";

type Res = { status: number; body: unknown };
type Req = { method: string; path: string; query: URLSearchParams; body: any; headers: Headers };

const db = supabaseAdmin as any;
const ok = (body: unknown): Res => ({ status: 200, body });
const err = (status: number, error: string): Res => ({ status, body: { error } });
const num = (v: unknown) => Number(v ?? 0);
const toArr = (s: string) => s.split("-").map(Number);
const TIER: Record<number, string> = { 6: "Super Jackpot", 5: "Jackpot", 4: "Gold", 3: "Silver", 2: "Bronze" };
const DECIMALS = 1e8; // basecro

async function q<T = any>(p: PromiseLike<{ data: T; error: any }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data;
}

export async function settings() {
  return q(db.from("site_settings").select("*").eq("id", "singleton").single());
}

// ---------- chain ----------
async function chain<T>(path: string): Promise<T> {
  const s = await settings();
  const base = chainBase(s.chain_rest_url);
  let last: unknown;
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(base + path, { headers: { Accept: "application/json" } });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return (await r.json()) as T;
    } catch (e) {
      last = e;
      await new Promise((r) => setTimeout(r, 500 * i));
    }
  }
  throw new Error(`Chain request failed: ${(last as Error)?.message}`);
}

async function paged<T>(path: string, key: string): Promise<T[]> {
  const out: T[] = [];
  let next: string | null = null;
  do {
    const sep = path.includes("?") ? "&" : "?";
    const r: any = await chain(`${path}${sep}pagination.limit=1000${next ? `&pagination.key=${encodeURIComponent(next)}` : ""}`);
    out.push(...(r[key] ?? []));
    next = r.pagination?.next_key || null;
  } while (next);
  return out;
}

async function tierPositions(path: string): Promise<any[]> {
  try { return await paged<any>(path, "positions"); } catch (e) { console.error("tier positions", e); return []; }
}

async function lottoStake(address: string): Promise<number> {
  const s = await settings();
  if (!s.validator_address) return 0;
  const [dels, pos] = await Promise.all([
    paged<any>(`/cosmos/staking/v1beta1/delegations/${address}`, "delegation_responses"),
    tierPositions(`/chainmain/tieredrewards/v1/positions/${address}`),
  ]);
  const { mergeStakes } = await import("./tier-stakes");
  return mergeStakes(dels, pos, s.validator_address).find((x) => x.address === address)?.amount ?? 0;
}

export async function jackpotInfo(includeLocked = true) {
  const s = await settings();
  const addr = s.jackpot_wallet_address;
  const now = new Date().toISOString();
  if (!addr) return { balance: "0", liquidBalance: "0", stakedBalance: "0", lockedBalance: "0", walletAddress: null, lastUpdated: now };
  const [bal, dels, positions] = await Promise.all([
    chain<any>(`/cosmos/bank/v1beta1/balances/${addr}`),
    paged<any>(`/cosmos/staking/v1beta1/delegations/${addr}`, "delegation_responses"),
    includeLocked ? paged<any>(`/chainmain/tieredrewards/v1/positions/${addr}`, "positions") : Promise.resolve([]),
  ]);
  const liquid = num(bal.balances?.find((b: any) => b.denom === "basecro")?.amount) / DECIMALS;
  const staked = dels.reduce((t, d) => t + num(d.balance.amount), 0) / DECIMALS;
  const locked = lockedBalance(positions, addr);
  // The payment bot wallet's CRO counts toward the jackpot and prize pool too.
  const bot = await (await import("./payout.server")).botInfo();
  const payout = bot.address && bot.address !== addr ? num(bot.balance) : 0;
  return { balance: String(liquid + staked + locked + payout), liquidBalance: String(liquid), stakedBalance: String(staked), lockedBalance: String(locked), payoutWalletBalance: String(payout), walletAddress: addr, lastUpdated: now };
}

// ---------- jobs ----------
async function logJob<T>(type: string, fn: () => Promise<T>): Promise<T> {
  const job = await q(db.from("sync_jobs").insert({ type }).select("id").single());
  try {
    const r = await fn();
    await db.from("sync_jobs").update({ status: "COMPLETED", completed_at: new Date().toISOString(), metadata: r }).eq("id", job.id);
    return r;
  } catch (e) {
    await db.from("sync_jobs").update({ status: "FAILED", completed_at: new Date().toISOString(), error: (e as Error).message }).eq("id", job.id);
    throw e;
  }
}

/** Reads every delegation to the lotto validator and refreshes stakes + tickets. */
export function syncAllStakes() {
  return logJob("WALLET_STAKE", async () => {
    const s = await settings();
    if (!s.validator_address) throw new Error("Validator address is not set in Settings");
    const [dels, pos] = await Promise.all([
      paged<any>(`/cosmos/staking/v1beta1/validators/${s.validator_address}/delegations`, "delegation_responses"),
      tierPositions(`/chainmain/tieredrewards/v1/positions`),
    ]);
    const { mergeStakes } = await import("./tier-stakes");
    const snapshot = mergeStakes(dels, pos, s.validator_address);
    await db.from("wallet_challenges").delete().lt("expires_at", new Date(Date.now() - 86_400_000).toISOString());
    return q(db.rpc("lotto_apply_stakes", { snapshot, full_snapshot: true }));
  });
}

export function cancelExpired() {
  return logJob("CANCEL_EXPIRED", async () => {
    const rows = await q(db.from("prizes").update({ status: "EXPIRED", updated_at: new Date().toISOString() })
      .eq("status", "PENDING").lte("expires_at", new Date().toISOString()).select("id"));
    return { cancelledCount: rows.length };
  });
}

export function runDraw() {
  return logJob("DRAW", async () => {
    await syncAllStakes().catch(() => null); // fresh tickets when possible; draw still runs on last snapshot
    // Draw awards use total jackpot holdings, including owned tier-locked principal.
    // The payment bot separately checks its available balance before broadcasting.
    const pool = num((await jackpotInfo()).balance);
    if (pool <= 0) throw new Error("Cannot run draw: jackpot wallet has zero balance");
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const winning = [...bytes].map((b) => String(b % 16).padStart(2, "0")).join("-");
    const seed = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
    return q(db.rpc("lotto_run_draw", { winning, pool, seed }));
  });
}

// ---------- shapes ----------
const drawJson = (d: any) => ({
  id: d.id, drawNumber: d.draw_number, winningNumbers: d.winning_numbers, winningNumbersArray: toArr(d.winning_numbers),
  prizePool: String(d.prize_pool), executedAt: d.executed_at,
  totalPaid: String((d.prizes ?? []).reduce((s: number, p: any) => s + Number(p.amount), 0)),
});

// ---------- auth ----------
async function adminUser(h: Headers) {
  const token = /^Bearer (.+)$/.exec(h.get("authorization") ?? "")?.[1];
  if (!token) return null;
  const { data } = await supabaseAdmin.auth.getUser(token);
  if (!data.user) return null;
  // Admin access is Google-only: an account without a Google identity never gets a role.
  const providers = (data.user.app_metadata?.["providers"] ?? []) as string[];
  if (!providers.includes("google")) return { user: data.user, role: null, google: false };
  const role = await q(db.from("user_roles").select("*").eq("user_id", data.user.id).maybeSingle());
  if (!role || !role.is_active) return { user: data.user, role: null, google: true };
  return { user: data.user, role, google: true };
}



export const BLOCKED_WALLETS = new Set(["cro1mm3g7ezjcaat0uqncuh4mv9uks9s30j3mzme7t"]);
async function isBlockedWallet(address: string) {
  if (!/^cro1[0-9a-z]{38,58}$/.test(address)) return false;
  if (BLOCKED_WALLETS.has(address)) return true;
  const w = await q(db.from("wallets").select("is_banned").eq("address", address).maybeSingle());
  return !!w?.is_banned;
}
async function walletByAddress(address: string) {
  return q(db.from("wallets").select("*").eq("address", address).maybeSingle());
}

/** Verifies a wallet signature over a one-time server challenge, then uses the challenge up. */
/** Account number + sequence from the chain ("0" when the account isn't on chain yet). */
async function accountInfo(address: string) {
  try {
    const s = await settings();
    const base = chainBase(s.chain_rest_url);
    const r = await fetch(`${base}/cosmos/auth/v1beta1/accounts/${address}`, { headers: { Accept: "application/json" } });
    if (r.ok) {
      const a: any = (await r.json()).account ?? {};
      const b = a.base_vesting_account?.base_account ?? a.base_account ?? a;
      if (b.account_number != null) return { accountNumber: String(b.account_number), sequence: String(b.sequence ?? "0") };
    }
  } catch { /* fall through */ }
  return { accountNumber: "0", sequence: "0" };
}

async function checkSigned(address: string, purpose: "login" | "claim", b: any): Promise<Res | null> {
  const { nonce, message, signature, pubKey, scheme, signed, bodyBytes, authInfoBytes } = b ?? {};
  if (!nonce || !message || !signature || !pubKey?.value) return err(400, "Signature required");
  const c = await q(db.from("wallet_challenges").select("*").eq("nonce", String(nonce)).maybeSingle());
  if (!c || c.used_at || Date.parse(c.expires_at) <= Date.now()) return err(401, "Sign-in code expired, please try again");
  if (c.address !== address || c.purpose !== purpose || c.message !== message) return err(401, "Signature doesn't match this request");
  const valid = scheme === "direct-proof"
    ? typeof bodyBytes === "string" && typeof authInfoBytes === "string" &&
      (verifyDirectProof("cro", address, message, pubKey.value, signature, bodyBytes, authInfoBytes, c.account_number ?? "0") ||
        verifyDirectAsAmino("cro", address, message, pubKey.value, signature, c.account_number ?? "0", c.sequence ?? "0"))
    : scheme === "amino-proof"
    ? verifyAminoProof("cro", address, message, pubKey.value, signature, signed)
    : verifyAdr36("cro", address, message, pubKey.value, signature);
  if (!valid) return err(401, `Invalid signature (checked: ${scheme || "message"} signing)`);
  const used = await q(db.from("wallet_challenges").update({ used_at: new Date().toISOString() })
    .eq("nonce", c.nonce).is("used_at", null).gt("expires_at", new Date().toISOString()).select("nonce"));
  if (!used.length) return err(401, "Sign-in code already used, please try again");
  return null;
}

// Wallet session token: HMAC(own secret, address|expiry) issued after a verified sign-in.
// The key is separate from every other credential, so no other token can mint wallet sessions.
async function walletKey() {
  const secret = process.env["WALLET_SESSION_SECRET"];
  if (!secret) throw new Error("Server not configured");
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
async function walletMac(payload: string) {
  const sig = await crypto.subtle.sign("HMAC", await walletKey(), new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function issueWalletToken(address: string) {
  const exp = Date.now() + 30 * 86400_000;
  return `${exp}.${await walletMac(`${address}|${exp}`)}`;
}
async function walletTokenValid(address: string, token: unknown) {
  if (typeof token !== "string") return false;
  const [exp, mac] = token.split(".");
  if (!exp || !mac || !(Number(exp) > Date.now())) return false;
  return safeEqual(await walletMac(`${address}|${exp}`), mac);
}

async function refreshWallet(address: string) {
  const amount = await lottoStake(address);
  await q(db.rpc("lotto_apply_stakes", { snapshot: [{ address, amount }], full_snapshot: false }));
  const w = await walletByAddress(address);
  return { address, stakeAmount: String(w?.stake_amount ?? amount), isEligible: !!w && !w.is_banned && num(w.stake_amount) > 0, walletId: w?.id };
}

// ---------- router ----------
export async function handle(r: Req): Promise<Res> {
  const { method, path, query } = r;
  const seg = path.split("/").filter(Boolean);
  const m = (pattern: string) => {
    const ps = pattern.split("/").filter(Boolean);
    if (ps.length !== seg.length) return null;
    const out: Record<string, string> = {};
    for (let i = 0; i < ps.length; i++) {
      if (ps[i]!.startsWith(":")) out[ps[i]!.slice(1)] = decodeURIComponent(seg[i]!);
      else if (ps[i] !== seg[i]) return null;
    }
    return out;
  };
  const GET = method === "GET", POST = method === "POST";
  let p: Record<string, string> | null;

  // Ban state is private: check it only inside supported actions, after
  // ownership verification. Challenges and unknown paths never consult bans.
  const blocked = () => err(403, "This wallet is not allowed to use CRO Lotto");

  // ----- public -----
  if (GET && m("/config/version")) return ok({ version: "2.0" });
  if (GET && m("/config/walletconnect")) {
    const s = await settings();
    return ok({ projectId: s.reown_project_id });
  }
  if (GET && m("/config/jackpot")) return ok({ jackpot: await jackpotInfo() });
  if (GET && m("/config/stats/overview")) return ok({ stats: await overview() });
  if (GET && m("/draws/latest")) {
    const d = await q(db.from("draws").select("*, prizes(amount)").order("draw_number", { ascending: false }).limit(1).maybeSingle());
    return d ? ok({ draw: drawJson(d) }) : err(404, "No draws yet");
  }
  if (GET && m("/draws")) {
    const { limit, offset } = pageRange(query, 20, 100);
    const rows = await q(db.from("draws").select("*, prizes(amount)").order("draw_number", { ascending: false }).range(offset, offset + limit - 1));
    return ok({ draws: rows.map(drawJson) });
  }
  if (GET && (p = m("/draws/number/:n"))) {
    const d = await q(db.from("draws").select("*, prizes(amount)").eq("draw_number", num(p["n"])).maybeSingle());
    return d ? ok({ draw: drawJson(d) }) : err(404, "Draw not found");
  }
  if (GET && (p = m("/prizes/draw/:id"))) {
    const rows = await q(db.from("prizes").select("id,draw_id,match_count,amount,status,created_at,wallets(address)").eq("draw_id", p["id"]).order("match_count", { ascending: false }));
    return ok({ prizes: rows.map((x: any) => ({ id: x.id, drawId: x.draw_id, walletAddress: x.wallets?.address, matchCount: x.match_count, amount: String(x.amount), status: x.status, createdAt: x.created_at })) });
  }
  if (POST && (p = m("/wallet/prizes/:address"))) {
    const address = p["address"];
    if (!address) return err(400, "Validation failed");
    // Only the signed-in owner of the wallet can read its prize history.
    if (!(await walletTokenValid(address, r.body?.walletToken))) return err(401, "Please connect your wallet again");
    if (await isBlockedWallet(address)) return blocked();
    return ok(await walletPrizes(address, walletRange(r.body, 100)));
  }
  if (POST && (p = m("/wallet/tickets/:address"))) {
    const address = p["address"];
    if (!address) return err(400, "Validation failed");
    if (!(await walletTokenValid(address, r.body?.walletToken))) return err(401, "Please connect your wallet again");
    if (await isBlockedWallet(address)) return blocked();
    return ok(await walletTickets(address, walletRange(r.body, 200)));
  }
  if (POST && m("/wallet/challenge")) {
    const { address, purpose } = r.body ?? {};
    if (typeof address !== "string" || !/^cro1[0-9a-z]{38,58}$/.test(address) || (purpose !== "login" && purpose !== "claim")) return err(400, "Validation failed");
    const nonce = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const host = siteHost(r.headers.get("x-forwarded-host") ?? r.headers.get("host"));
    const message = `CRO Lotto ${purpose === "login" ? "sign-in" : "claim all prizes"} · ${host} · ${address} · code ${nonce}`;
    const acct = await accountInfo(address);
    await q(db.from("wallet_challenges").insert({ nonce, address, purpose, message, account_number: acct.accountNumber, sequence: acct.sequence,
      expires_at: new Date(Date.now() + 5 * 60_000).toISOString() }));
    return ok({ nonce, message, ...acct });
  }
  if (POST && m("/wallet/authenticate")) {
    const address = r.body?.address;
    if (!address) return err(400, "Validation failed");
    const bad = await checkSigned(address, "login", r.body);
    if (bad) return bad;
    if (await isBlockedWallet(address)) return blocked();
    return ok({ success: true, ...(await refreshWallet(address)), walletToken: await issueWalletToken(address) });
  }
  if (POST && (p = m("/wallet/refresh-delegation/:address"))) {
    const address = p["address"]!;
    if (!(await walletTokenValid(address, r.body?.walletToken))) {
      const adm = await adminUser(r.headers);
      if (!adm?.role) return err(401, "Please sign in with your wallet again");
    }
    if (await isBlockedWallet(address)) return blocked();
    return ok({ success: true, ...(await refreshWallet(address)) });
  }
  if (POST && (p = m("/wallet/claim/:address"))) {
    const address = p["address"]!;
    const bad = await checkSigned(address, "claim", r.body);
    if (bad) return bad;
    if (await isBlockedWallet(address)) return blocked();
    const w = await walletByAddress(address);
    if (!w) return err(404, "Wallet not found");
    const now = new Date().toISOString();
    const rows = await q(db.from("prizes").update({ status: "CLAIMED", claimed_at: now, updated_at: now })
      .eq("wallet_id", w.id).eq("status", "PENDING").gt("expires_at", now).select("id,amount,match_count,claimed_at"));
    if (!rows.length) return err(400, "No prizes to claim");
    return ok({ success: true, claimedCount: rows.length, totalAmount: String(rows.reduce((t: number, x: any) => t + num(x.amount), 0)),
      prizes: rows.map((x: any) => ({ id: x.id, amount: String(x.amount), tierName: TIER[x.match_count], claimedAt: x.claimed_at })) });
  }

  if (POST && m("/visit")) {
    const b = r.body ?? {};
    const visitorId = String(b.visitorId ?? "").slice(0, 64);
    if (!/^[\w-]{8,64}$/.test(visitorId)) return err(400, "Validation failed");
    // Unverified addresses are anonymous visits, not a way to query ban state.
    const address = typeof b.address === "string" && /^cro1[0-9a-z]{38,58}$/.test(b.address)
      && await walletTokenValid(b.address, b.walletToken) ? b.address : null;
    if (address && await isBlockedWallet(address)) return ok({ success: true });
    const ua = (r.headers.get("user-agent") ?? "").slice(0, 400);
    const platform = ["Android App", "iOS App", "Installed PWA", "Browser"].includes(b.platform) ? b.platform : "Browser";
    const ip = (r.headers.get("cf-connecting-ip") ?? "").trim() || null;
    const country = (r.headers.get("cf-ipcountry") ?? "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2) || null;
    await q(db.from("visits").insert({ visitor_id: visitorId, address, ip, country, platform, browser: browserName(ua), user_agent: ua }));
    return ok({ success: true });
  }


  // ----- admin sign-in helpers -----
  if (GET && m("/auth/setup")) {
    const { count } = await db.from("user_roles").select("id", { count: "exact", head: true });
    return ok({ needsSetup: !count });
  }
  if (POST && m("/auth/setup")) {
    const me = await adminUser(r.headers);
    if (!me?.google) return err(401, "Please sign in with Google first");
    const { count } = await db.from("user_roles").select("id", { count: "exact", head: true });
    if (count) return err(403, "An admin already exists");
    const owner = (process.env["ADMIN_OWNER_EMAIL"] ?? "").trim().toLowerCase();
    if (!owner || (me.user.email ?? "").toLowerCase() !== owner) return err(403, "This account can't become the main admin");
    await q(db.from("user_roles").insert({ user_id: me.user.id, role: "SUPER_ADMIN", name: r.body?.name || null }));
    return ok({ success: true });
  }

  // ----- admin -----
  const a = await adminUser(r.headers);
  if (!a) return err(401, "Please sign in");
  if (GET && m("/auth/me")) { if (a.role) {
    // One sign-in entry per admin per hour, with the caller's IP and country.
    const recent = (await db.from("admin_audit_log").select("id").eq("actor_email", a.user.email).eq("action", "admin_session").gte("created_at", new Date(Date.now() - 36e5).toISOString()).limit(1)).data;
    if (!recent?.length) await db.from("admin_audit_log").insert({ actor_email: a.user.email, action: "admin_session", details: { ip: r.headers.get("cf-connecting-ip"), country: r.headers.get("cf-ipcountry"), agent: r.headers.get("user-agent") } });
  } return ok({ user: { id: a.user.id, email: a.user.email, isAdmin: !!a.role, role: a.role?.role, name: a.role?.name } }); }
  if (!a.role) return err(403, "This account doesn't have admin access");
  const audit = (action: string, details?: unknown) => db.from("admin_audit_log").insert({ actor_email: a.user.email, action, details: details ?? null });
  // Anything that moves money, changes rules or removes access is for the super admin only.
  const superOnly = () => a.role.role === "SUPER_ADMIN" ? null : err(403, "Only a super admin can do this");
  let denied: Res | null;

  if (GET && m("/api/admin/stats/visitors")) return ok(await visitorStats(query.get("period") ?? "daily"));
  if (GET && (p = m("/api/admin/stats/address/:address"))) return ok(await addressDetails(p["address"]!));
  if (GET && m("/api/admin/site-settings/stats/overview")) {
    const o = await overview();
    return ok({ stats: { ...o, participants: o.eligibleWallets, drawsCompleted: o.totalDraws, nextDrawAt: nextThursday() } });
  }
  if (GET && m("/api/admin/site-settings")) {
    const s = await settings();
    return ok({ settings: { ticketCost: num(s.ticket_cost), minimumPrize: num(s.minimum_prize), jackpotWalletAddress: s.jackpot_wallet_address, hotWalletAddress: s.hot_wallet_address, validatorAddress: s.validator_address, validatorMoniker: s.validator_moniker, chainRestUrl: s.chain_rest_url, payoutBotEnabled: !!s.payout_bot_enabled, payoutMaxPerRun: num(s.payout_max_per_run), payoutMaxPerDay: num(s.payout_max_per_day), paymentBotMnemonic: s.payment_bot_mnemonic_enc ? "*********" : "", paymentWalletChangedAt: s.payment_wallet_changed_at, payoutBot: await (await import("./payout.server")).botInfo(), ...maskedConnections(s) } });
  }
  if (method === "PUT" && m("/api/admin/site-settings")) {
    if ((denied = superOnly())) return denied;
    const b = r.body ?? {};
    const upd: Record<string, unknown> = { updated_at: new Date().toISOString() };
    try {
      Object.assign(upd, settingsUpdates(b));
      Object.assign(upd, await connectionUpdates(b));
      if (typeof b.payoutBotEnabled === "boolean") upd["payout_bot_enabled"] = b.payoutBotEnabled;
      const mn = b.paymentBotMnemonic;
      if (typeof mn === "string" && mn.trim() && mn !== "*********") {
        const pb = await import("./payout.server");
        upd["payment_bot_mnemonic_enc"] = await pb.encryptMnemonic(pb.normalizeMnemonic(mn));
        upd["payment_wallet_changed_at"] = new Date().toISOString();
        upd["payout_bot_enabled"] = false; // a new wallet must be checked with a manual run first
      }
    } catch (error) { return err(400, (error as Error).message); }
    await q(db.from("site_settings").update(upd).eq("id", "singleton"));
    await audit("settings_update", { fields: Object.keys(upd).filter((k) => k !== "updated_at"), paymentWalletReplaced: "payment_bot_mnemonic_enc" in upd });
    return ok({ success: true });
  }
  if (GET && m("/api/admin/payouts")) {
    const { limit, offset } = payoutRange(query);
    const fetchPage = (start: number, size: number) => db.from("payout_runs").select("*", { count: "exact" })
      .order("started_at", { ascending: false }).order("id", { ascending: false }).range(start, start + size - 1);
    const { data, count, error } = await fetchPage(offset, limit === "all" ? 500 : limit);
    if (error) throw new Error(error.message);
    const runs = [...(data ?? [])];
    const total = count ?? 0;
    if (limit === "all") {
      // Chunk reads so All is not silently truncated by the database response limit.
      while (runs.length < total) {
        const page = await fetchPage(runs.length, 500);
        if (page.error) throw new Error(page.error.message);
        if (!page.data?.length) break;
        runs.push(...page.data);
      }
    }
    // Count distinct transactions per run so the list can point to Details when a run sent several.
    const ids = runs.map((r: any) => r.id);
    const txs: Record<string, Set<string>> = {};
    for (let i = 0; i < ids.length; i += 200) {
      const { data: items, error: e } = await db.from("payout_run_items").select("run_id,tx_hash").in("run_id", ids.slice(i, i + 200)).not("tx_hash", "is", null).limit(10000);
      if (e) throw new Error(e.message);
      for (const it of items ?? []) (txs[it.run_id] ??= new Set()).add(it.tx_hash as string);
    }
    for (const r of runs as any[]) r.tx_count = Math.max(txs[r.id]?.size ?? 0, r.tx_hash ? 1 : 0);
    return ok({ runs, total, limit, offset });
  }
  if (GET && (p = m("/api/admin/payouts/:id"))) {
    return ok({ items: await q(db.from("payout_run_items").select("*").eq("run_id", p["id"]).order("draw_number", { ascending: false })) });
  }
  if (POST && m("/api/admin/payouts/clear-wallet")) {
    if ((denied = superOnly())) return denied;
    await q(db.from("site_settings").update({ payment_bot_mnemonic_enc: null, payout_bot_enabled: false, payment_wallet_changed_at: new Date().toISOString() }).eq("id", "singleton"));
    await audit("payment_wallet_removed");
    return ok({ success: true });
  }
  if (GET && m("/api/admin/audit-log")) {
    const rows = await q(db.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(200));
    return ok({ entries: rows });
  }
  if (POST && m("/api/admin/payouts/run")) {
    if ((denied = superOnly())) return denied;
    await audit("manual_payout");
    try { return ok(await (await import("./payout.server")).runPayout("manual")); }
    catch (e) { return err(500, (e as Error).message); }
  }
  if (GET && m("/api/admin/draws")) {
    const requestedLimit = Number(query.get("limit") ?? 100);
    const requestedOffset = Number(query.get("offset") ?? 0);
    const limit = Number.isFinite(requestedLimit) ? Math.max(1, Math.min(500, Math.floor(requestedLimit))) : 100;
    const offset = Number.isFinite(requestedOffset) ? Math.max(0, Math.floor(requestedOffset)) : 0;
    const { data, count, error } = await db.from("draws").select("*", { count: "exact" })
      .order("draw_number", { ascending: false }).range(offset, offset + limit - 1);
    if (error) throw new Error(error.message);
    return ok({ draws: (data ?? []).map(drawJson), total: count ?? 0, limit, offset });
  }
  if (GET && m("/api/admin/wallets")) {
    const rows = await q(db.from("wallets").select("*").order("stake_amount", { ascending: false }).limit(pageRange(query, 200, 1000).limit));
    return ok({ wallets: rows.map((w: any) => ({ id: w.id, address: w.address, stakeAmount: String(w.stake_amount), isBanned: w.is_banned, banReason: w.ban_reason, lastSyncAt: w.last_sync_at })) });
  }
  if (POST && (p = m("/api/admin/wallets/:id/sync"))) {
    const w = await q(db.from("wallets").select("address").eq("id", p["id"]).single());
    return ok(await refreshWallet(w.address));
  }
  if (POST && (p = m("/api/admin/wallets/:id/ban"))) {
    if ((denied = superOnly())) return denied;
    await audit("wallet_ban", { walletId: p["id"] });
    await q(db.from("wallets").update({ is_banned: true, ban_reason: r.body?.reason ?? null, updated_at: new Date().toISOString() }).eq("id", p["id"]));
    await q(db.from("tickets").update({ is_active: false }).eq("wallet_id", p["id"]));
    return ok({ success: true });
  }
  if (GET && m("/api/admin/tickets/wallets")) {
    const { limit, offset } = payoutRange(query);
    const rows = await q(db.rpc("lotto_ticket_wallets", { _search: (query.get("search") ?? "").trim().slice(0, 80), _limit: limit === "all" ? 100000 : limit, _offset: offset }));
    return ok({ wallets: rows.map((x: any) => ({ address: x.address, stakeAmount: String(x.stake_amount), ticketCount: Number(x.ticket_count), newest: x.newest })), total: Number(rows[0]?.total ?? 0) });
  }
  if (GET && (p = m("/api/admin/tickets/wallet/:address"))) return ok(await walletTickets(p["address"]!, { limit: 5000, offset: 0 }));
  if (GET && m("/api/admin/tickets")) {
    const rows = await q(db.from("tickets").select("id,number,is_active,is_custom,created_at,wallets(address)").eq("is_active", true).order("created_at", { ascending: false }).limit(pageRange(query, 100, 1000).limit));
    return ok({ tickets: rows.map((t: any) => ({ id: t.id, numbers: t.number, walletAddress: t.wallets?.address, isActive: t.is_active, type: t.is_custom ? "Custom" : "Auto", createdAt: t.created_at })) });
  }
  if (GET && m("/api/admin/prizes")) {
    const { limit, offset } = payoutRange(query);
    const wallet = (query.get("wallet") ?? "").trim().toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
    const fetchPage = (start: number, size: number) => {
      let sel = db.from("prizes").select(`*,wallets${wallet ? "!inner" : ""}(address),tickets(number),draws(draw_number)`, { count: "exact" });
      if (wallet) sel = sel.ilike("wallets.address", `%${wallet}%`);
      // id tiebreaker: prizes share created_at within a draw, and unstable ties make chunked reads skip rows.
      return sel.order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + size - 1);
    };
    const { data, count, error } = await fetchPage(offset, limit === "all" ? 500 : limit);
    if (error) throw new Error(error.message);
    const rows = [...(data ?? [])];
    const total = count ?? 0;
    if (limit === "all") {
      // Chunk reads so All is not silently truncated by the database response limit.
      const size = 500;
      const seen = new Set(rows.map((x: any) => x.id));
      const starts: number[] = [];
      for (let s = rows.length; s < total; s += size) starts.push(s);
      // Bounded parallel chunks: sequential 500-row reads made All take ~40s for 20k prizes.
      for (let i = 0; i < starts.length; i += 8) {
        const pages = await Promise.all(starts.slice(i, i + 8).map((s) => fetchPage(s, size)));
        for (const p of pages) {
          if (p.error) throw new Error(p.error.message);
          for (const x of p.data ?? []) if (!seen.has(x.id)) { seen.add(x.id); rows.push(x); }
        }
      }
    }
    return ok({ total, prizes: rows.map((x: any) => ({ id: x.id, drawNumber: x.draws?.draw_number, matchCount: x.match_count, amount: String(x.amount), status: x.status === "CLAIMED" && x.paid_at ? "PAID" : x.status, walletAddress: x.wallets?.address, ticketNumbers: x.tickets?.number, expiresAt: x.expires_at, transactionHash: x.paid_at ? x.transaction_hash : null })) });
  }
  if (GET && m("/api/admin/prizes/expired/preview")) {
    const { count } = await db.from("prizes").select("id", { count: "exact", head: true }).eq("status", "PENDING").lte("expires_at", new Date().toISOString());
    return ok({ count: count ?? 0 });
  }
  if (POST && m("/api/admin/prizes/cancel-expired")) {
    if ((denied = superOnly())) return denied;
    await audit("cancel_expired_prizes");
    return ok(await cancelExpired());
  }
  if (GET && m("/api/admin/users")) {
    const roles = await q(db.from("user_roles").select("*").order("created_at"));
    const users = await Promise.all(roles.map(async (x: any) => {
      const { data } = await supabaseAdmin.auth.admin.getUserById(x.user_id);
      return { id: x.user_id, email: data.user?.email, name: x.name, walletAddress: x.wallet_address, role: x.role, isActive: x.is_active };
    }));
    return ok({ users });
  }
  if (POST && m("/api/admin/users")) {
    if (a.role.role !== "SUPER_ADMIN") return err(403, "Only a super admin can add admins");
    const { name, walletAddress, role } = r.body ?? {};
    const email = String(r.body?.email ?? "").trim().toLowerCase();
    if (!email.includes("@")) return err(400, "A Google email address is required");
    // Pre-register the email; signing in with Google on the same address links to this account.
    let userId: string | undefined;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: true });
    if (data?.user) userId = data.user.id;
    else {
      for (let page = 1; !userId && page <= 20; page++) {
        const { data: l } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
        const existing = l?.users.find((u) => u.email?.toLowerCase() === email);
        // Someone may have registered this email first with their own password: never hand that account the role.
        if (existing && !canBecomeAdmin(existing)) return err(409, "An account with this email already exists and did not sign in with Google only. Remove that account first.");
        userId = existing?.id;
        if (!l || l.users.length < 200) break;
      }
      if (!userId) return err(400, error?.message ?? "Couldn't add this email");
    }
    const { count: dup } = await db.from("user_roles").select("id", { count: "exact", head: true }).eq("user_id", userId);
    if (dup) return err(400, "This email is already an admin");
    await q(db.from("user_roles").insert({ user_id: userId, name: name || null, wallet_address: walletAddress || null, role: role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN" }));
    await audit("admin_added", { email, role: role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "ADMIN" });
    return ok({ success: true });
  }
  if (method === "DELETE" && (p = m("/api/admin/users/:id"))) {
    if (a.role.role !== "SUPER_ADMIN") return err(403, "Only a super admin can remove admins");
    if (p["id"] === a.user.id) return err(400, "You can't remove yourself");
    await supabaseAdmin.auth.admin.deleteUser(p["id"]!);
    await audit("admin_removed", { userId: p["id"] });
    return ok({ success: true });
  }
  if (GET && m("/api/admin/jobs")) {
    const { limit, offset } = payoutRange(query);
    const fetchPage = (start: number, size: number) => db.from("sync_jobs").select("*", { count: "exact" })
      // id tiebreaker: jobs can share created_at, and unstable ties make chunked reads skip rows.
      .order("created_at", { ascending: false }).order("id", { ascending: false }).range(start, start + size - 1);
    const { data, count, error } = await fetchPage(offset, limit === "all" ? 500 : limit);
    if (error) throw new Error(error.message);
    const rows = [...(data ?? [])];
    const total = count ?? 0;
    if (limit === "all") {
      // Chunk reads so All is not silently truncated by the database response limit.
      const size = 500;
      const seen = new Set(rows.map((x: any) => x.id));
      const starts: number[] = [];
      for (let s = rows.length; s < total; s += size) starts.push(s);
      for (let i = 0; i < starts.length; i += 8) {
        const pages = await Promise.all(starts.slice(i, i + 8).map((s) => fetchPage(s, size)));
        for (const p of pages) {
          if (p.error) throw new Error(p.error.message);
          for (const x of p.data ?? []) if (!seen.has(x.id)) { seen.add(x.id); rows.push(x); }
        }
      }
    }
    return ok({ jobs: rows, total });
  }
  if (POST && (p = m("/api/admin/jobs/:name"))) {
    if ((denied = superOnly())) return denied;
    if (p["name"] !== "sync" && p["name"] !== "draw") return err(404, "Unknown job");
    await audit("manual_job", { job: p["name"] });
    try { return ok(p["name"] === "sync" ? await syncAllStakes() : await runDraw()); }
    catch (e) { return err(500, (e as Error).message); }
  }
  return err(404, "Not found");
}

async function overview() {
  const [w, t, d, latest] = await Promise.all([
    db.from("wallets").select("id", { count: "exact", head: true }).eq("is_banned", false).gt("stake_amount", 0),
    db.from("tickets").select("id", { count: "exact", head: true }).eq("is_active", true),
    db.from("draws").select("id", { count: "exact", head: true }),
    db.from("draws").select("draw_number").order("draw_number", { ascending: false }).limit(1).maybeSingle(),
  ]);
  return { eligibleWallets: w.count ?? 0, activeTickets: t.count ?? 0, latestDrawNumber: latest.data?.draw_number ?? 0, totalDraws: d.count ?? 0 };
}

function nextThursday() {
  const d = new Date();
  d.setUTCHours(21, 0, 0, 0);
  while (d.getUTCDay() !== 4 || d <= new Date()) d.setUTCDate(d.getUTCDate() + 1), d.setUTCHours(21, 0, 0, 0);
  return d.toISOString();
}

async function walletTickets(address: string, { limit, offset }: { limit: number; offset: number }) {
  const w = (await q(db.from("wallets").select("id").eq("address", address).limit(1)))[0];
  if (!w) return { tickets: [], total: 0 };
  const res = await db.from("tickets").select("id,number,is_custom,created_at", { count: "exact" }).eq("wallet_id", w.id).eq("is_active", true).order("created_at", { ascending: false }).order("id").range(offset, offset + limit - 1);
  if (res.error) throw new Error(res.error.message);
  return { tickets: (res.data ?? []).map((t: any) => ({ id: t.id, numbers: t.number, type: t.is_custom ? "Custom" : "Auto", createdAt: t.created_at })), total: res.count ?? 0 };
}
async function walletPrizes(address: string, { limit, offset }: { limit: number; offset: number }) {
  const w = await walletByAddress(address);
  const empty = { totalPrizes: 0, totalWon: "0", totalClaimed: "0", pendingCount: 0, pendingAmount: "0", expiringCount: 0, expiringAmount: "0" };
  if (!w) return { wallet: { id: null, address, stakeAmount: "0" }, stats: empty, recentPrizes: [], claimablePrizes: [], total: 0 };
  const all = await q(db.from("prizes").select("*").eq("wallet_id", w.id).order("created_at", { ascending: false }).order("id"));
  const now = Date.now(), soon = now + 30 * 864e5;
  const claimable = all.filter((x: any) => x.status === "PENDING" && Date.parse(x.expires_at) > now);
  const expiring = claimable.filter((x: any) => Date.parse(x.expires_at) <= soon);
  const sum = (l: any[]) => String(l.reduce((t, x) => t + num(x.amount), 0));
  const shape = (x: any) => ({ id: x.id, drawId: x.draw_id, matchCount: x.match_count, tierName: TIER[x.match_count], amount: String(x.amount), status: x.status === "CLAIMED" && x.paid_at ? "PAID" : x.status, txHash: x.transaction_hash ?? null, paidAt: x.paid_at ?? null, expiresAt: x.expires_at, claimedAt: x.claimed_at, createdAt: x.created_at, isExpiringSoon: Date.parse(x.expires_at) <= soon });
  return {
    wallet: { id: w.id, address, stakeAmount: String(w.stake_amount) },
    stats: { totalPrizes: all.length, totalWon: sum(all), totalClaimed: sum(all.filter((x: any) => x.status === "CLAIMED")), pendingCount: claimable.length, pendingAmount: sum(claimable), expiringCount: expiring.length, expiringAmount: sum(expiring) },
    recentPrizes: all.slice(offset, offset + limit).map(shape),
    total: all.length,
    claimablePrizes: claimable.map(shape),
  };
}

// ---------- visitor statistics ----------
function browserName(ua: string) {
  if (/EdgA?\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/Firefox|FxiOS/.test(ua)) return "Firefox";
  if (/Chrome|CriOS/.test(ua)) return /; wv\)/.test(ua) ? "Android WebView" : "Chrome";
  if (/Safari/.test(ua)) return "Safari";
  return ua ? "Other" : null;
}

async function allVisits(cols: string, since?: string) {
  const out: any[] = [];
  for (let from = 0; from < 200_000; from += 1000) {
    let qq = db.from("visits").select(cols).order("created_at", { ascending: true }).range(from, from + 999);
    if (since) qq = qq.gte("created_at", since);
    const rows = await q<any[]>(qq);
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

async function visitorStats(period: string) {
  const now = new Date();
  const since = period === "yearly" ? undefined
    : period === "monthly" ? new Date(Date.UTC(now.getUTCFullYear() - 1, now.getUTCMonth() + 1, 1)).toISOString()
    : new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10);
  const rows = await allVisits("visitor_id,address,country,platform,browser,created_at", since);
  const keyOf = (d: string) => period === "yearly" ? d.slice(0, 4) : period === "monthly" ? d.slice(0, 7) : d.slice(0, 10);
  const buckets = new Map<string, { v: Set<string>; a: Set<string>; n: number }>();
  if (period === "daily") for (let i = 29; i >= 0; i--) buckets.set(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10), { v: new Set(), a: new Set(), n: 0 });
  if (period === "monthly") for (let i = 11; i >= 0; i--) buckets.set(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)).toISOString().slice(0, 7), { v: new Set(), a: new Set(), n: 0 });
  const countries: Record<string, Set<string>> = {}, platforms: Record<string, Set<string>> = {};
  const vAll = new Set<string>(), aAll = new Set<string>();
  for (const x of rows) {
    const b = buckets.get(keyOf(x.created_at)) ?? buckets.set(keyOf(x.created_at), { v: new Set(), a: new Set(), n: 0 }).get(keyOf(x.created_at))!;
    b.v.add(x.visitor_id); b.n++; vAll.add(x.visitor_id);
    if (x.address) { b.a.add(x.address); aAll.add(x.address); }
    (countries[x.country || "Unknown"] ??= new Set()).add(x.visitor_id);
    (platforms[x.platform === "Browser" ? x.browser || "Browser" : x.platform] ??= new Set()).add(x.visitor_id);
  }
  // Latest visit per address
  const last = new Map<string, any>();
  for (const x of rows) if (x.address) last.set(x.address, x);
  const toList = (o: Record<string, Set<string>>) => Object.entries(o).map(([name, s]) => ({ name, value: s.size })).sort((a, b) => b.value - a.value);
  return {
    totals: { visitors: vAll.size, addresses: aAll.size, visits: rows.length },
    series: [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, b]) => ({ date, visitors: b.v.size, addresses: b.a.size, visits: b.n })),
    countries: toList(countries),
    platforms: toList(platforms),
    addresses: [...last.values()].reverse().map((x) => ({ address: x.address, lastSeen: x.created_at, country: x.country, platform: x.platform, browser: x.browser })),
  };
}

async function addressDetails(address: string) {
  const visits = await q<any[]>(db.from("visits").select("ip,country,platform,browser,user_agent,created_at").eq("address", address).order("created_at", { ascending: false }).limit(50));
  const w = await walletByAddress(address);
  const tickets = w ? (await db.from("tickets").select("id", { count: "exact", head: true }).eq("wallet_id", w.id).eq("is_active", true)).count ?? 0 : 0;
  const prizes = await walletPrizes(address, { limit: 1, offset: 0 });
  return { address, wallet: w ? { stakeAmount: String(w.stake_amount), isBanned: w.is_banned, lastSyncAt: w.last_sync_at, createdAt: w.created_at } : null, activeTickets: tickets, prizeStats: prizes.stats, visits };
}
