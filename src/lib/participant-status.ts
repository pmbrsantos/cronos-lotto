export type ParticipantStatus = "Active" | "Inactive" | "Banned";
export type ParticipantFilter = ParticipantStatus | "All";
export const DEFAULT_PARTICIPANT_FILTER: ParticipantFilter = "Active";

type Participant = { isBanned?: boolean; stakeAmount?: string | number; stake?: string | number };

export function participantStatus(wallet: Participant): ParticipantStatus {
  if (wallet.isBanned) return "Banned";
  const stake = Number(wallet.stakeAmount ?? wallet.stake ?? 0);
  return Number.isFinite(stake) && stake > 0 ? "Active" : "Inactive";
}

export function filterParticipants<T extends Participant>(wallets: T[], filter: ParticipantFilter): T[] {
  return filter === "All" ? wallets : wallets.filter((wallet) => participantStatus(wallet) === filter);
}