// Pure payout rules (shared by the payment bot and its tests).
export const PAYOUT_MEMO = "CRO Lotto - prize payment";
export const MAX_PRIZES_PER_RUN = 50;
export const GAS_PRICE = 0.025; // basecro per gas

export const toBasecro = (cro: number | string) => BigInt(Math.round(Number(cro) * 1e8));

export function feeFor(count: number) {
  const gas = BigInt(80_000 + 45_000 * count);
  return { gas, fee: BigInt(Math.ceil(Number(gas) * GAS_PRICE)) };
}

export type PayoutItem = { prize_id: string; address: string; amount: number | string };

/** Decides whether a batch can be paid with the given balance (in basecro). */
export function planPayout(items: PayoutItem[], balance: bigint) {
  const batch = items.slice(0, MAX_PRIZES_PER_RUN);
  const total = batch.reduce((s, i) => s + toBasecro(i.amount), 0n);
  const { gas, fee } = feeFor(batch.length);
  if (!batch.length) return { ok: false as const, reason: "NOTHING", batch, total, gas, fee };
  if (balance < total + fee) return { ok: false as const, reason: "INSUFFICIENT_BALANCE", batch, total, gas, fee };
  return { ok: true as const, batch, total, gas, fee };
}
