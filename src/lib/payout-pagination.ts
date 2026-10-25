export type PayoutPageSize = 50 | 100 | "all";

export function payoutPageSize(value: unknown): PayoutPageSize {
  return value === "all" ? "all" : Number(value) === 100 ? 100 : 50;
}

export function payoutPage(value: unknown): number {
  const page = Number(value ?? 1);
  return Number.isFinite(page) ? Math.max(1, Math.floor(page)) : 1;
}

export function payoutRange(query: URLSearchParams) {
  const limit = payoutPageSize(query.get("limit"));
  const value = Number(query.get("offset") ?? 0);
  const offset = limit === "all" ? 0 : Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return { limit, offset };
}