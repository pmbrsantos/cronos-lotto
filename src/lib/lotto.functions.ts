import { createServerFn } from "@tanstack/react-start";

const PUBLIC = /^\/(config\/(version|jackpot|stats\/overview)|draws(\/latest|\/number\/\d+)?|prizes\/draw\/[0-9a-f-]{36}|wallet\/prizes\/[a-z0-9]+)$/;

// Public read-only data for pages (works during server rendering too).
export const lottoGet = createServerFn({ method: "GET" })
  .inputValidator((d: { path: string; query?: Record<string, string> }) => {
    if (!PUBLIC.test(d.path)) throw new Error("Not allowed");
    return d;
  })
  .handler(async ({ data }) => {
    const { handle } = await import("./lotto.server");
    const r = await handle({ method: "GET", path: data.path, query: new URLSearchParams(data.query ?? {}), body: null, headers: new Headers() });
    if (r.status !== 200) throw new Error((r.body as { error?: string })?.error ?? `Request failed (${r.status})`);
    return JSON.parse(JSON.stringify(r.body)) as any;
  });
