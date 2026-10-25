export type TierPosition = { owner: string; validator: string; amount: string; delegator_address?: string };
export type Delegation = { delegation: { delegator_address: string; validator_address?: string }; balance: { amount: string } };

const DECIMALS = 1e8;

/** Counts owned locked principal across validators, not internal holder delegations. */
export function lockedBalance(positions: TierPosition[], owner: string) {
  return positions.filter((p) => p.owner === owner)
    .reduce((total, p) => total + (Number(p.amount) || 0), 0) / DECIMALS;
}

/** Merges normal delegations with time-locked tier positions on one validator, crediting each position's owner. */
export function mergeStakes(dels: Delegation[], positions: TierPosition[], validator: string) {
  const mine = positions.filter((p) => p.validator === validator);
  const hidden = new Set(positions.map((p) => p.delegator_address).filter(Boolean));
  const totals = new Map<string, number>();
  const add = (a: string, v: number) => totals.set(a, (totals.get(a) ?? 0) + v);
  for (const d of dels) {
    if (d.delegation.validator_address && d.delegation.validator_address !== validator) continue;
    if (hidden.has(d.delegation.delegator_address)) continue;
    add(d.delegation.delegator_address, Number(d.balance.amount) || 0);
  }
  for (const p of mine) add(p.owner, Number(p.amount) || 0);
  return [...totals].map(([address, v]) => ({ address, amount: v / DECIMALS }));
}
