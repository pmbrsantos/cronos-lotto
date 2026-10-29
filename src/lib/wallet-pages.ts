export const PRIZES_PER_PAGE = 25;
export const TICKETS_PER_PAGE = 50;

/** Normalizes a requested page into a safe offset/limit window. */
export function walletRange(body: { offset?: unknown; limit?: unknown } | undefined, max: number) {
  const l = Number(body?.limit ?? max);
  const o = Number(body?.offset ?? 0);
  const limit = Number.isFinite(l) ? Math.min(max, Math.max(1, Math.floor(l))) : max;
  const offset = Number.isFinite(o) ? Math.max(0, Math.floor(o)) : 0;
  return { limit, offset };
}

export function pageCount(total: number, size: number) {
  return Math.max(1, Math.ceil(total / size));
}
