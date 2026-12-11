// Payment bot: pays CLAIMED prizes from the payout wallet. Worker only.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { mnemonicToSeedSync, validateMnemonic } from "@scure/bip39";
import { wordlist } from "@scure/bip39/wordlists/english";
import { HDKey } from "@scure/bip32";
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha2";
import { ripemd160 } from "@noble/hashes/legacy";
import { base64, bech32 } from "@scure/base";
import { sendMsg, txAuthInfo, txBody, txRaw, signDocBytes } from "./proto";
import { PAYOUT_MEMO, MAX_PRIZES_PER_RUN, CHAIN_ID, planPayout, overLimit, payoutLimits, unexplainedDrop } from "./payout-plan";
import { chainBase } from "./settings-rules";
import { settings } from "./lotto.server";
import { restakeFee } from "./restake-fees";

const db = supabaseAdmin as any;
const te = new TextEncoder(), td = new TextDecoder();

async function aesKey() {
  const k = process.env["PAYMENT_BOT_KEY"];
  if (!k) throw new Error("Payment bot encryption key is missing");
  return crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", te.encode(k)), "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptMnemonic(m: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(), te.encode(m)));
  return `${base64.encode(iv)}.${base64.encode(ct)}`;
}
async function decryptMnemonic(v: string) {
  const [iv, ct] = v.split(".");
  return td.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(base64.decode(iv!)) }, await aesKey(), new Uint8Array(base64.decode(ct!))));
}
export function normalizeMnemonic(m: string) {
  const n = m.trim().toLowerCase().split(/\s+/).join(" ");
  if (!validateMnemonic(n, wordlist)) throw new Error("Payment Bot Mnemonic is not a valid recovery phrase");
  return n;
}

async function signer() {
  const s: any = await settings();
  const m = s.payment_bot_mnemonic_enc ? await decryptMnemonic(s.payment_bot_mnemonic_enc) : null;
  if (!m) return null;
  const key = HDKey.fromMasterSeed(mnemonicToSeedSync(normalizeMnemonic(m))).derive("m/44'/394'/0'/0/0");
  const pub = key.publicKey!, priv = key.privateKey!;
  const address = bech32.encode("cro", bech32.toWords(ripemd160(sha256(pub))));
  return { address, pub, priv, base: chainBase(s.chain_rest_url) };
}

async function getJson(url: string, init?: RequestInit) {
  const r = await fetch(url, { ...init, headers: { Accept: "application/json", "Content-Type": "application/json" } });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 404) throw new Error(j?.message || `HTTP ${r.status}`);
  return { status: r.status, j };
}
async function balanceOf(base: string, address: string) {
  const { j } = await getJson(`${base}/cosmos/bank/v1beta1/balances/${address}/by_denom?denom=basecro`);
  return BigInt(j?.balance?.amount ?? "0");
}

async function lastRun() {
  return (await db.from("payout_runs").select("status, started_at, balance_before, total_amount, fee_basecro, signer_address").not("balance_before", "is", null).order("started_at", { ascending: false }).limit(1).maybeSingle()).data;
}

async function checkedDrop(base: string, address: string, balanceCro: number, prev: Awaited<ReturnType<typeof lastRun>>) {
  const drop = unexplainedDrop(prev, address, balanceCro);
  if (!drop || !prev?.started_at) return drop;
  const since = Date.parse(prev.started_at);
  if (!Number.isFinite(since)) return drop;
  let fees = 0n;
  const seen = new Set<string>();
  // A failed or incomplete history read never silently clears a security warning.
  try {
    for (let page = 1; page <= 10; page++) {
      const url = new URL(`${base}/cosmos/tx/v1beta1/txs`);
      url.searchParams.set('query', `message.sender='${address}'`);
      url.searchParams.set('order_by', 'ORDER_BY_DESC');
      url.searchParams.set('limit', '100');
      url.searchParams.set('page', String(page));
      const { status, j } = await getJson(url.toString());
      if (status !== 200 || !Array.isArray(j.tx_responses) || !Array.isArray(j.txs) || j.txs.length !== j.tx_responses.length) return drop;
      if (!j.tx_responses.length) return unexplainedDrop(prev, address, balanceCro, Number(fees) / 1e8);
      for (let i = 0; i < j.tx_responses.length; i++) {
        const r = j.tx_responses[i];
        const time = Date.parse(r.timestamp);
        if (!Number.isFinite(time) || !r.txhash || seen.has(r.txhash)) return drop;
        if (time < since) return unexplainedDrop(prev, address, balanceCro, Number(fees) / 1e8);
        seen.add(r.txhash);
        fees += restakeFee(j.txs[i], address);
      }
    }
  } catch { /* Retain the original alert when history cannot be verified. */ }
  return drop;
}

export async function botInfo() {
  try {
    const sg = await signer();
    if (!sg) return { address: null, balance: null };
    const bal = Number(await balanceOf(sg.base, sg.address)) / 1e8;
    return { address: sg.address, balance: String(bal), unexplainedDrop: await checkedDrop(sg.base, sg.address, bal, await lastRun()) };
  } catch (e) { return { address: null, balance: null, error: (e as Error).message }; }
}

export async function runPayout(trigger: "schedule" | "manual") {
  const s: any = await settings();
  if (trigger === "schedule" && !s.payout_bot_enabled) return { skipped: "Automatic payouts are off" };
  const run = (await db.from("payout_runs").insert({ trigger }).select("id").single()).data;
  if (!run) throw new Error("Could not start payout run");
  const finish = (u: Record<string, unknown>) => db.from("payout_runs").update({ finished_at: new Date().toISOString(), ...u }).eq("id", run.id);
  let locked: any[] = [];
  const unlock = () => locked.length ? db.from("prizes").update({ payout_run_id: null }).eq("payout_run_id", run.id).is("paid_at", null) : null;
  try {
    const sg = await signer();
    if (!sg) { await finish({ status: "FAILED", error: "Payment Bot Mnemonic is not set" }); return { status: "FAILED" }; }
    // Sign only for the pinned chain: stop before locking anything if the node reports another one.
    const { j: ni } = await getJson(`${sg.base}/cosmos/base/tendermint/v1beta1/node_info`).catch(() => ({ j: {} as any }));
    if (ni?.default_node_info?.network !== CHAIN_ID) { await finish({ signer_address: sg.address, status: "FAILED", error: "The chain node did not report the Crypto.org mainnet; nothing was signed" }); return { status: "FAILED" }; }
    const { data, error } = await db.rpc("lotto_lock_payout", { _run: run.id, _max: MAX_PRIZES_PER_RUN });
    if (error) throw new Error(error.message);
    locked = data ?? [];
    const prev = await lastRun();
    const balance = await balanceOf(sg.base, sg.address);
    const drop = await checkedDrop(sg.base, sg.address, Number(balance) / 1e8, prev);
    if (drop > 0) {
      await unlock();
      await db.from("site_settings").update({ payout_bot_enabled: false }).eq("id", "singleton");
      await finish({ signer_address: sg.address, balance_before: Number(balance) / 1e8, status: "BALANCE_ALERT", error: `${drop} CRO left the wallet without a logged payout. Automatic payouts switched off.` });
      return { status: "BALANCE_ALERT" };
    }
    const plan = planPayout(locked, balance);
    const base = { signer_address: sg.address, balance_before: Number(balance) / 1e8, prize_count: plan.batch.length, total_amount: Number(plan.total) / 1e8, fee_basecro: Number(plan.fee) };
    if (!plan.ok) {
      await unlock();
      await finish({ ...base, status: plan.reason === "NOTHING" ? "NOTHING_TO_PAY" : "INSUFFICIENT_BALANCE", error: plan.reason === "NOTHING" ? null : "Wallet balance can't cover all prizes plus the fee" });
      return { status: plan.reason };
    }
    const since = new Date(Date.now() - 864e5).toISOString();
    const today = (await db.from("payout_runs").select("total_amount").in("status", ["PAID", "SENT_UNCONFIRMED", "PARTIAL"]).gte("started_at", since)).data ?? [];
    const limits = payoutLimits(s.payout_max_per_run, s.payout_max_per_day);
    const limitMsg = overLimit(Number(plan.total) / 1e8, today.reduce((t: number, x: any) => t + Number(x.total_amount ?? 0), 0), limits.perRun, limits.perDay);
    if (limitMsg) { await unlock(); await finish({ ...base, status: "LIMIT_REACHED", error: limitMsg }); return { status: "LIMIT_REACHED" }; }
    await db.from("payout_run_items").insert(plan.batch.map((i: any) => ({ run_id: run.id, prize_id: i.prize_id, address: i.address, amount: i.amount, draw_number: i.draw_number, match_count: i.match_count })));

    const { j: acc } = await getJson(`${sg.base}/cosmos/auth/v1beta1/accounts/${sg.address}`);
    const a = acc.account?.base_account ?? acc.account ?? {};
    const chainId = CHAIN_ID;
    const accNum = BigInt(a.account_number ?? 0);
    let seq = BigInt(a.sequence ?? 0);

    // One transaction per wallet, each with a single transfer of that wallet's total.
    const sent: { g: typeof plan.groups[number]; hash: string }[] = [];
    let errText: string | null = null;
    for (const g of plan.groups) {
      const body = txBody([sendMsg(sg.address, g.address, String(g.total))], PAYOUT_MEMO);
      const auth = txAuthInfo(sg.pub, seq, plan.txFee, plan.gas);
      const sig = secp256k1.sign(sha256(signDocBytes(body, auth, chainId, accNum)), sg.priv, { lowS: true }).toCompactRawBytes();
      const { j: br } = await getJson(`${sg.base}/cosmos/tx/v1beta1/txs`, { method: "POST", body: JSON.stringify({ tx_bytes: base64.encode(txRaw(body, auth, sig)), mode: "BROADCAST_MODE_SYNC" }) }).catch((e) => ({ j: { message: (e as Error).message } as any }));
      const tr = br.tx_response ?? {};
      if (!tr.txhash || tr.code) { errText = `${g.address}: ${tr.raw_log || br.message || "Broadcast rejected"}`; break; }
      // Accepted by the network: mark paid right away so a prize can never be paid twice.
      const now = new Date().toISOString();
      await db.from("prizes").update({ paid_at: now, transaction_hash: tr.txhash, updated_at: now }).in("id", g.prizeIds).eq("status", "CLAIMED");
      await db.from("payout_run_items").update({ tx_hash: tr.txhash, status: "SENT_UNCONFIRMED" }).eq("run_id", run.id).eq("address", g.address);
      sent.push({ g, hash: tr.txhash });
      seq++;
    }
    await unlock(); // releases prizes of wallets not paid in this run
    if (!sent.length) { await finish({ ...base, status: "FAILED", error: errText }); return { status: "FAILED" }; }

    let failed = 0, unconfirmed = 0;
    for (const { g, hash } of sent) {
      let st = "SENT_UNCONFIRMED";
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, 3000));
        const { status: hs, j } = await getJson(`${sg.base}/cosmos/tx/v1beta1/txs/${hash}`).catch(() => ({ status: 0, j: {} as any }));
        if (hs === 200 && j.tx_response) {
          if (j.tx_response.code) {
            st = "FAILED"; failed++;
            errText = [errText, `${g.address}: ${j.tx_response.raw_log || "Transaction failed on chain"}`].filter(Boolean).join("; ");
            await db.from("prizes").update({ paid_at: null, transaction_hash: null, payout_run_id: null }).in("id", g.prizeIds);
          } else st = "PAID";
          break;
        }
      }
      if (st === "SENT_UNCONFIRMED") unconfirmed++;
      await db.from("payout_run_items").update({ status: st }).eq("run_id", run.id).eq("address", g.address);
    }
    const okGroups = sent.length - failed;
    const allDone = sent.length === plan.groups.length && failed === 0;
    const status = okGroups === 0 ? "FAILED" : !allDone ? "PARTIAL" : unconfirmed ? "SENT_UNCONFIRMED" : "PAID";
    const paidGroups = sent.map((x) => x.g);
    await finish({ ...base, status, tx_hash: sent[0]!.hash, error: errText,
      prize_count: paidGroups.reduce((n, g) => n + g.prizeIds.length, 0),
      total_amount: Number(paidGroups.reduce((t, g) => t + g.total, 0n)) / 1e8,
      fee_basecro: Number(plan.txFee) * sent.length });
    return { status, txHashes: sent.map((x) => x.hash), prizes: plan.batch.length };
  } catch (e) {
    await unlock();
    await finish({ status: "FAILED", error: (e as Error).message });
    throw e;
  }
}
