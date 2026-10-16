import { queryOptions } from "@tanstack/react-query";

import { lottoGet } from "./lotto.functions";

// CRO Lotto backend running inside this app (wallet sign-in, admin, payout script).
export const API_BASE = "/api/public/lotto";

export type Draw = {
  id: string;
  drawNumber: number;
  winningNumbers: string;
  winningNumbersArray: number[];
  prizePool: string;
  totalPaid?: string;
  executedAt: string;
};
export type Prize = {
  id: string;
  drawId: string;
  walletAddress: string;
  matchCount: number;
  amount: string;
  status: string;
  createdAt: string;
};

async function get<T>(path: string): Promise<T> {
  const [p, qs] = path.split("?");
  return lottoGet({ data: { path: p!, query: Object.fromEntries(new URLSearchParams(qs ?? "")) } }) as Promise<T>;
}

const stale = 60_000;

export const jackpotQuery = queryOptions({
  queryKey: ["jackpot"],
  queryFn: () => get<{ jackpot: { balance: string } }>("/config/jackpot").then((r) => r.jackpot),
  staleTime: stale,
});
export const statsQuery = queryOptions({
  queryKey: ["stats"],
  queryFn: () =>
    get<{ stats: { eligibleWallets: number; activeTickets: number; latestDrawNumber: number; totalDraws: number } }>(
      "/config/stats/overview",
    ).then((r) => r.stats),
  staleTime: stale,
});
export const versionQuery = queryOptions({
  queryKey: ["version"],
  queryFn: () => get<{ version: string }>("/config/version").then((r) => r.version),
  staleTime: 10 * stale,
});
export const latestDrawQuery = queryOptions({
  queryKey: ["draw", "latest"],
  queryFn: () => get<{ draw: Draw }>("/draws/latest").then((r) => r.draw),
  staleTime: stale,
});
export const drawsQuery = (limit = 20, offset = 0) =>
  queryOptions({
    queryKey: ["draws", limit, offset],
    queryFn: () => get<{ draws: Draw[] }>(`/draws?limit=${limit}&offset=${offset}`).then((r) => r.draws),
    staleTime: stale,
  });
export const drawByNumberQuery = (n: number) =>
  queryOptions({
    queryKey: ["draw", "number", n],
    queryFn: () => get<{ draw: Draw }>(`/draws/number/${n}`).then((r) => r.draw),
    staleTime: stale,
  });
export const drawPrizesQuery = (drawId: string) =>
  queryOptions({
    queryKey: ["prizes", drawId],
    queryFn: () => get<{ prizes: Prize[] }>(`/prizes/draw/${drawId}`).then((r) => r.prizes),
    staleTime: stale,
  });

export const TIERS = [
  { match: 6, name: "Super Jackpot", share: "1/1.08 (split)", divisor: 1.08 },
  { match: 5, name: "Jackpot", share: "1/13.65 (split)", divisor: 13.65 },
  { match: 4, name: "Gold", share: "1/274", divisor: 274 },
  { match: 3, name: "Silver", share: "1/5,450", divisor: 5450 },
  { match: 2, name: "Bronze", share: "1/27,171", divisor: 27171 },
];

// Visitor's own number style (from their browser/phone language); en-US during server render.
const LOCALE = typeof navigator !== "undefined" ? navigator.language : "en-US";
export const tierLabel = (m: number) => TIERS.find((t) => t.match === m)?.name ?? `${m} Match`;
export const fmtCRO = (v: string | number, d = 2) =>
  `${Number(v).toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d })} CRO`;
export const fmtNum = (v: number) => v.toLocaleString(LOCALE);
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "UTC", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }) + " UTC";
export const shortAddr = (a: string) => `${a.slice(0, 8)}...${a.slice(-6)}`;

export const STAKE_URL = "https://cronosstaking.com/stake";
