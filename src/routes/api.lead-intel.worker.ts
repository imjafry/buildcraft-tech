import { createFileRoute } from "@tanstack/react-router";

/**
 * Background worker endpoint for AI Lead Intelligence, called by a scheduler (for example
 * Supabase pg_cron + pg_net, or any cron service) with `Authorization: Bearer <CRON_SECRET>`.
 * Each call processes jobs for up to ~25 seconds. See docs/LEAD-INTELLIGENCE.md.
 */
export const Route = createFileRoute("/api/lead-intel/worker")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authenticateCronRequest } = await import("@/integrations/supabase/cron-auth");
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          const { runWorker } = await import("@/lib/lead-intel/server/worker.server");
          const url = new URL(request.url);
          const budget = Math.min(
            55_000,
            Math.max(5_000, Number(url.searchParams.get("budget_ms")) || 25_000),
          );
          const report = await runWorker({
            budgetMs: budget,
            workerId: `cron-${crypto.randomUUID().slice(0, 6)}`,
          });
          return Response.json({ ok: true, report }, { headers: { "cache-control": "no-store" } });
        } catch (error) {
          console.error("[lead-intel worker]", (error as Error).message);
          return Response.json(
            { ok: false, error: "Worker failed. Check the server logs." },
            { status: 500 },
          );
        }
      },
    },
  },
});
