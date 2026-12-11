import { createFileRoute } from "@tanstack/react-router";

// Called by the scheduler: sync (daily), draw (Thursdays 21:00 UTC). Only the managed scheduler credential is accepted.
export const Route = createFileRoute("/api/public/jobs/$job")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const managedFail = await authenticateCronRequest(request);
        if (managedFail) return managedFail;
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
          console.error(e);
          return Response.json({ error: "Job failed" }, { status: 500 });
        }
      },
    },
  },
});
