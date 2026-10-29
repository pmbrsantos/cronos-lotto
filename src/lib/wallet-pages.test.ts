import { describe, expect, it } from "vitest";
import { pageCount, walletRange } from "./wallet-pages";

describe("wallet pages", () => {
  it("pages cover every prize: 60 prizes at 25 per page is 3 pages", () => {
    expect(pageCount(60, 25)).toBe(3);
    const seen = [1, 2, 3].flatMap((p) => { const { limit, offset } = walletRange({ limit: 25, offset: (p - 1) * 25 }, 100); return Array.from({ length: Math.max(0, Math.min(limit, 60 - offset)) }, (_, i) => offset + i); });
    expect(new Set(seen).size).toBe(60);
  });
  it("caps oversized and invalid requests", () => {
    expect(walletRange({ limit: 99999, offset: -5 }, 200)).toEqual({ limit: 200, offset: 0 });
    expect(walletRange({ limit: "x", offset: "y" }, 100)).toEqual({ limit: 100, offset: 0 });
  });
});
