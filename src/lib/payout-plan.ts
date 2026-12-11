// Pure payout rules (shared by the payment bot and its tests).
export const PAYOUT_MEMO = "CRO Lotto - prize payment";
export const MAX_PRIZES_PER_RUN = 50;
export const GAS_PRICE = 0.025; // basecro per gas
/** The only chain the payment bot signs for. */
export const CHAIN_ID = "crypto-org-chain-mainnet-1";
/** Hard CRO ceilings that Admin settings can never exceed; raising them is a deliberate code change. */
export const PAYOUT_CEILING = { perRun: 2000, perDay: 5000 } as const;

/** Effective payout limits: the saved ones, never above the ceilings; invalid values fall back to the defaults. */
export function payoutLimits(perRun: unknown, perDay: unknown) {
  const pick = (v: unknown, fallback: number, max: number) => { const n = Number(v); return Math.min(v != null && Number.isFinite(n) && n > 0 ? n : fallback, max); };
  return { perRun: pick(perRun, 300, PAYOUT_CEILING.perRun), perDay: pick(perDay, 1000, PAYOUT_CEILING.perDay) };
}

export const toBasecro = (cro: number | string) => BigInt(Math.round(Number(cro) * 1e8));

export function feeFor(count: number) {
  const gas = BigInt(80_000 + 45_000 * count);
  return { gas, fee: BigInt(Math.ceil(Number(gas) * GAS_PRICE)) };
}

export type PayoutItem = { prize_id: string; address: string; amount: number | string };
export type PayoutGroup = { address: string; total: bigint; prizeIds: string[] };

/** One payment per wallet: sums each wallet's prizes, keeping first-seen order. */
export function groupByAddress(items: PayoutItem[]): PayoutGroup[] {
  const m = new Map<string, PayoutGroup>();
  for (const i of items) {
    const g = m.get(i.address) ?? { address: i.address, total: 0n, prizeIds: [] };
    g.total += toBasecro(i.amount); g.prizeIds.push(i.prize_id); m.set(i.address, g);
  }
  return [...m.values()];
}

/** Decides whether a batch can be paid with the given balance (in basecro). Each wallet is a separate one-transfer transaction. */
export function planPayout(items: PayoutItem[], balance: bigint) {
  const batch = items.slice(0, MAX_PRIZES_PER_RUN);
  const groups = groupByAddress(batch);
  const total = batch.reduce((s, i) => s + toBasecro(i.amount), 0n);
  const per = feeFor(1);
  const gas = per.gas, fee = per.fee * BigInt(groups.length);
  if (!batch.length) return { ok: false as const, reason: "NOTHING", batch, groups, total, gas, fee, txFee: per.fee };
  if (balance < total + fee) return { ok: false as const, reason: "INSUFFICIENT_BALANCE", batch, groups, total, gas, fee, txFee: per.fee };
  return { ok: true as const, batch, groups, total, gas, fee, txFee: per.fee };
}

/** Stops a run whose total would go over the per-run or per-day CRO limit (amounts in CRO). */
export function overLimit(totalCro: number, paidTodayCro: number, maxPerRun: number, maxPerDay: number): string | null {
  if (totalCro > maxPerRun) return `Run total ${totalCro.toFixed(2)} CRO is above the ${maxPerRun} CRO per-run limit`;
  if (paidTodayCro + totalCro > maxPerDay) return `Would pay ${(paidTodayCro + totalCro).toFixed(2)} CRO today, above the ${maxPerDay} CRO daily limit`;
  return null;
}

export type PrevRun = { status: string; balance_before: number | null; total_amount: number | null; fee_basecro: number | null; signer_address: string | null };

/** CRO missing from the wallet that no logged run explains (0 when none). Deposits never count as a drop. */
export function unexplainedDrop(prev: PrevRun | null | undefined, address: string, balanceCro: number, verifiedRestakeFeesCro = 0): number {
  if (!prev || prev.balance_before == null || prev.signer_address !== address) return 0;
  const sent = ["PAID", "SENT_UNCONFIRMED", "PARTIAL"].includes(prev.status) ? Number(prev.total_amount ?? 0) + Number(prev.fee_basecro ?? 0) / 1e8 : 0;
  const drop = Number(prev.balance_before) - sent - balanceCro - verifiedRestakeFeesCro;
  return drop > 0.001 ? Math.round(drop * 1e8) / 1e8 : 0;
}
