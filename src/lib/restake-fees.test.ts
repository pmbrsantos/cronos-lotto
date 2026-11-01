import { describe, expect, it } from 'vitest';
import { restakeFee } from './restake-fees';
import { unexplainedDrop } from './payout-plan';

const address = 'cro1bot';
const exec = { '@type': '/cosmos.authz.v1beta1.MsgExec', grantee: address };
const fee = { amount: [{ denom: 'basecro', amount: '50000' }] };
const tx = { body: { messages: [exec] }, auth_info: { fee } };
const prev = { status: 'NOTHING_TO_PAY', balance_before: 100, total_amount: 0, fee_basecro: 0, signer_address: address };
describe('restaking fee exemption', () => {
  it('ignores five Authz Exec fees totaling the reported 0.0025 CRO', () => {
    const fees = restakeFee(tx, address) * 5n;
    expect(fees).toBe(250000n);
    expect(unexplainedDrop(prev, address, 99.9975, Number(fees) / 1e8)).toBe(0);
  });
  it('still warns for ordinary sends alongside restaking', () => {
    expect(restakeFee({ ...tx, body: { messages: [{ '@type': '/cosmos.bank.v1beta1.MsgSend' }] } }, address)).toBe(0n);
    expect(unexplainedDrop(prev, address, 94.9975, 0.0025)).toBe(5);
  });
  it('does not exempt a mixed Exec and Send transaction', () => {
    expect(restakeFee({ ...tx, body: { messages: [exec, { '@type': '/cosmos.bank.v1beta1.MsgSend' }] } }, address)).toBe(0n);
  });
  it('does not exempt fees paid by someone else', () => {
    expect(restakeFee({ ...tx, auth_info: { fee: { ...fee, granter: 'cro1other' } } }, address)).toBe(0n);
    expect(restakeFee(tx, 'cro1other')).toBe(0n);
  });
});