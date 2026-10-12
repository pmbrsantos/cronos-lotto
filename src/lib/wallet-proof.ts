// Browser-safe amino proof shared by the Onchain extension and Ult App.
// It is signed only, never broadcast; account/sequence zero make it invalid on chain.
export function aminoProofDoc(address: string, memo: string) {
  return {
    chain_id: "crypto-org-chain-mainnet-1",
    account_number: "0",
    sequence: "0",
    fee: { amount: [{ denom: "basecro", amount: "5000" }], gas: "200000" },
    msgs: [{ type: "cosmos-sdk/MsgSend", value: { from_address: address, to_address: address, amount: [{ denom: "basecro", amount: "1" }] } }],
    memo,
  };
}