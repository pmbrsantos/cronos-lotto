import { createFileRoute } from "@tanstack/react-router";

// Called by the scheduler: sync (daily), draw (Thursdays 21:00 UTC). Requires the private job token.
export const Route = createFileRoute("/api/public/jobs/$job")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const managedFail = await authenticateCronRequest(request);
        if (managedFail) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: token } = await (supabaseAdmin as any).rpc("lotto_job_token");
          const given = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
          if (!token || given !== token) return managedFail;
        }
        const lotto = await import("@/lib/lotto.server");
        try {
          if (params.job === "sync") {
            const r = await lotto.syncAllStakes();
            await lotto.cancelExpired();
            return Response.json(r);
          }
          if (params.job === "payout") return Response.json(await (await import("@/lib/payout.server")).runPayout("schedule"));
          if (params.job === "draw") return Response.json(await lotto.runDraw());
          return new Response("Unknown job", { status: 404 });
        } catch (e) {
          return Response.json({ error: (e as Error).message }, { status: 500 });
        }
      },
    },
  },
});
