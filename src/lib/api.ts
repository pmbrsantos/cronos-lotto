import { queryOptions } from "@tanstack/react-query";

// Existing CRO Lotto backend (kept as the source of truth for draws, tickets and prizes).
export const API_BASE = "https://lotto-cro.tedcrypto.io/api";

export type Draw = {
  id: string;
  drawNumber: number;
  winningNumbers: string;
  winningNumbersArray: number[];
  prizePool: string;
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
  const res = await fetch(`${API_BASE}${path}`);
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json() as Promise<T>;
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
  { match: 6, name: "Jackpot", share: "92.29%" },
  { match: 5, name: "Second Prize", share: "7.33%" },
  { match: 4, name: "Third Prize", share: "0.33%" },
  { match: 3, name: "Fourth Prize", share: "0.05%" },
];

export const tierLabel = (m: number) => TIERS.find((t) => t.match === m)?.name ?? `${m} Match`;
export const fmtCRO = (v: string | number, d = 2) =>
  `${Number(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })} CRO`;
export const fmtNum = (v: number) => v.toLocaleString("en-US");
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "UTC", year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit",
  }) + " UTC";
export const shortAddr = (a: string) => `${a.slice(0, 8)}...${a.slice(-6)}`;

export const STAKE_URL =
  "https://www.mintscan.io/wallet/stake?chain=crypto-org&src=crocncl1s078nr9kp4ulsxgnsasnr3k6zg5q9erps348eg&type=stake";
