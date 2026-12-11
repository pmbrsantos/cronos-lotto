import { createFileRoute } from "@tanstack/react-router";

// Single HTTP entry for wallet sign-in and the admin panel.
// Each action checks its own caller (wallet signature or admin session).
async function serve(request: Request, splat: string | undefined) {
  const { handle } = await import("@/lib/lotto.server");
  const url = new URL(request.url);
  const body = request.method === "GET" || request.method === "DELETE" ? null : await request.json().catch(() => ({}));
  try {
    const r = await handle({ method: request.method, path: "/" + (splat ?? ""), query: url.searchParams, body, headers: request.headers });
    return Response.json(r.body, { status: r.status, headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    // Details stay in the server log: database and provider messages are never sent to callers.
    return Response.json({ error: "Server error" }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/public/lotto/$")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: ({ request, params }) => serve(request, params._splat),
      POST: ({ request, params }) => serve(request, params._splat),
      PUT: ({ request, params }) => serve(request, params._splat),
      DELETE: ({ request, params }) => serve(request, params._splat),
    },
  },
});
