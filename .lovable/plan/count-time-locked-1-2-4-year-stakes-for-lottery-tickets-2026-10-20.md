# Count time-locked (1, 2, 4 year) stakes for lottery tickets

## What changes for players
- CRO locked on CROnquerorsNode in any tier (1, 2 or 4 years) earns tickets exactly like normal staking: 1 ticket per 200 CRO.
- A wallet's tickets = (normal stake + all its locked positions on CROnquerorsNode) / 200.
- Locked CRO is credited to the person who owns it, not to the hidden network address that holds the lock.
- A position still counts while its exit countdown runs (the CRO stays staked with the validator); it stops counting once it leaves the validator.
- The wallet page and Admin show the combined stake.

## Why a change is needed
The network holds each locked position in its own separate address. Today the daily sync reads every delegation to our validator, so locked CRO is either missed or credited to that internal address instead of the real owner.

## Technical details
- `src/lib/lotto.server.ts`:
  - Daily sync: page through `/chainmain/tieredrewards/v1/positions`, keep those with `validator === settings.validator_address`, sum `amount` per `owner`. Collect each position's `delegator_address` and drop those from the normal `/validators/{v}/delegations` snapshot, then merge both into one snapshot for `lotto_apply_stakes` (full snapshot, unchanged SQL).
  - Single-wallet refresh (sign-in / refresh-delegation): add `/chainmain/tieredrewards/v1/positions/{owner}` filtered to our validator to the normal delegation amount.
  - Wallet balance lookup used for display includes locked positions too.
- Verify: run the sync against mainnet, check a known position owner gets the combined stake, and that no position-holder addresses appear as participants (clean up any existing ones by setting them to zero stake through the normal full sync).
- Add a vitest case for the merge rule (owner credited, internal address excluded, other validators ignored).
- Update How It Works copy: "Stake or lock CRO (1, 2 or 4 year tiers) with our validator".
