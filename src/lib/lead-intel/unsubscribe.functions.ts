import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/**
 * Public unsubscribe handling for outreach emails. The token is an HMAC of the address, so
 * only someone holding the link can unsubscribe that address; no login is needed.
 */
export async function unsubscribeToken(token: string): Promise<{ ok: boolean; email?: string }> {
  const { verifyToken } = await import("./server/crypto.server");
  const payload = await verifyToken<{ e: string }>("unsubscribe", token);
  if (!payload?.e) return { ok: false };
  const { serviceDb } = await import("./server/db.server");
  const { suppress } = await import("./server/outreach.server");
  await suppress(serviceDb(), payload.e, "unsubscribed", "unsubscribe_link");
  return { ok: true, email: payload.e };
}

export const unsubscribeFn = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string().min(10).max(600) }))
  .handler(async ({ data }) => {
    try {
      const r = await unsubscribeToken(data.token);
      if (!r.ok) return { ok: false as const, error: "This unsubscribe link is not valid." };
      const [user, domain] = (r.email ?? "").split("@");
      return { ok: true as const, masked: `${(user ?? "").slice(0, 2)}…@${domain ?? ""}` };
    } catch {
      return {
        ok: false as const,
        error:
          "We could not process the request. Reply “no thanks” to the email instead and you will not be contacted again.",
      };
    }
  });
