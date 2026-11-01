// Only verified Authz Exec fees are exempt; mixed transactions and transfer principal are not.
type Message = { '@type'?: string; grantee?: string };
export type ChainTransaction = {
  body?: { messages?: Message[] };
  auth_info?: { fee?: { payer?: string; granter?: string; amount?: { denom: string; amount: string }[] } };
};
export function restakeFee(tx: ChainTransaction, address: string): bigint {
  const messages = tx.body?.messages;
  const fee = tx.auth_info?.fee;
  if (!messages?.length || !messages.every(m => m['@type'] === '/cosmos.authz.v1beta1.MsgExec' && m.grantee === address)) return 0n;
  if (!fee || fee.granter || (fee.payer && fee.payer !== address)) return 0n;
  return (fee.amount ?? []).filter(c => c.denom === 'basecro').reduce((sum, c) => sum + BigInt(c.amount), 0n);
}