import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { pageHead } from "@/lib/page-head";
import { unsubscribeFn } from "@/lib/lead-intel/unsubscribe.functions";

/**
 * Opt-out page linked from every outreach email. GET shows a confirmation button (so link
 * scanners cannot unsubscribe people); POST handles RFC 8058 one-click unsubscribe.
 * Not indexed and not part of the sitemap.
 */
export const Route = createFileRoute("/unsubscribe")({
  validateSearch: z.object({ t: z.string().max(600).optional().catch(undefined) }),
  head: () => pageHead("Unsubscribe", "Stop receiving emails from BuildCraft.", true),
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("t") ?? "";
        const { unsubscribeToken } = await import("@/lib/lead-intel/unsubscribe.functions");
        const r = await unsubscribeToken(token).catch(() => ({ ok: false }));
        return new Response(r.ok ? "Unsubscribed" : "Invalid link", {
          status: r.ok ? 200 : 400,
          headers: { "cache-control": "no-store" },
        });
      },
    },
  },
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const { t } = Route.useSearch();
  const [state, setState] = useState<{ status: "idle" | "busy" | "done" | "error"; text: string }>({
    status: "idle",
    text: "",
  });
  const confirm = async () => {
    if (!t) return;
    setState({ status: "busy", text: "" });
    const r = await unsubscribeFn({ data: { token: t } }).catch(() => ({
      ok: false as const,
      error: "Something went wrong. Please try again.",
    }));
    setState(
      r.ok
        ? { status: "done", text: `${r.masked} will not receive any more emails from BuildCraft.` }
        : { status: "error", text: r.error },
    );
  };
  return (
    <>
      <header className="wrap page-intro">
        <h1 className="display">Unsubscribe</h1>
      </header>
      <article className="wrap legal">
        <section>
          {!t ? (
            <p>
              This link is incomplete. Reply “no thanks” to the email you received and you will not
              be contacted again.
            </p>
          ) : state.status === "done" ? (
            <p role="status">Done. {state.text}</p>
          ) : (
            <>
              <p>
                Confirm that you no longer want to receive emails from Jafry at BuildCraft. This
                takes effect immediately.
              </p>
              {state.status === "error" && <p role="alert">{state.text}</p>}
              <p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void confirm()}
                  disabled={state.status === "busy"}
                >
                  {state.status === "busy" ? "Unsubscribing…" : "Unsubscribe"}
                </button>
              </p>
            </>
          )}
        </section>
      </article>
    </>
  );
}
