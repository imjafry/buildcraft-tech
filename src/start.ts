import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachAdminAuth } from "@/lib/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

/**
 * Lets Vercel's edge cache public HTML pages for a minute and serve the cached copy while it
 * refreshes in the background, so most visitors skip server rendering. Browsers still revalidate
 * every time (max-age=0). Admin pages, server functions, errors and anything that sets a cookie
 * are never cached. Content edited in Admin shows up within about a minute.
 */
const PUBLIC_HTML_CACHE = "public, max-age=0, s-maxage=60, stale-while-revalidate=86400";
const NEVER_CACHE = /^\/(admin|api|unsubscribe)(\/|$)/;

const cacheMiddleware = createMiddleware().server(
  async ({ request, pathname, handlerType, next }) => {
    const result = await next();
    const response = result instanceof Response ? result : result.response;
    if (
      handlerType === "router" &&
      request.method === "GET" &&
      !NEVER_CACHE.test(pathname) &&
      response.status === 200 &&
      (response.headers.get("content-type") ?? "").startsWith("text/html") &&
      !response.headers.has("set-cookie") &&
      !request.headers.has("authorization")
    ) {
      try {
        response.headers.set("cache-control", PUBLIC_HTML_CACHE);
      } catch {
        // Immutable headers: leave the response as it is.
      }
    }
    return result;
  },
);

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachAdminAuth],
  requestMiddleware: [errorMiddleware, csrfMiddleware, cacheMiddleware],
}));
