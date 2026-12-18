import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { siteData } from "@/lib/content/site-data";
import { SiteProvider } from "@/components/site/site-context";
import { PublicLayout } from "@/components/site/shell";
import { ConsentBanner } from "@/components/site/consent-banner";
import { revealScript } from "@/components/site/motion";
import { Toaster } from "@/components/ui/sonner";
import { captureAttribution } from "@/lib/attribution";

/** Strip host-injected “Edit with Lovable” badge if the edge proxy inserts it. */
const stripHostBadgeScript = `(()=>{const r=()=>{document.getElementById("lovable-badge")?.remove()};r();new MutationObserver(r).observe(document.documentElement,{childList:true,subtree:true})})();`;

function NotFoundComponent() {
  return (
    <section className="wrap not-found">
      <p className="mono">404</p>
      <h1 className="display">This page isn’t here.</h1>
      <p className="lede">The address may have changed, or the page was never published.</p>
      <div className="not-found-actions">
        <Link to="/" className="btn btn-primary">
          Go to the homepage
        </Link>
        <Link to="/work" className="btn btn-ghost">
          See the work
        </Link>
      </div>
    </section>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <section className="wrap not-found">
      <p className="mono">Error</p>
      <h1 className="display">This page didn’t load.</h1>
      <p className="lede">
        Something went wrong on our side. Try again, or go back to the homepage.
      </p>
      <div className="not-found-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            void router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <a href="/" className="btn btn-ghost">
          Go to the homepage
        </a>
      </div>
    </section>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => siteData(),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "BuildCraft — Web app & SaaS development studio" },
      {
        name: "description",
        content:
          "Independent engineering studio building web applications, dashboards, e-commerce and APIs for startups and brands worldwide.",
      },
      { name: "author", content: "Jafry Mondol Deep" },
      { name: "theme-color", content: "#131315" },
      { name: "color-scheme", content: "dark" },
      { property: "og:site_name", content: "Buildcraft Studio" },
      { property: "og:locale", content: "en_US" },
      ...(import.meta.env["VITE_GOOGLE_SITE_VERIFICATION"]
        ? [
            {
              name: "google-site-verification",
              content: String(import.meta.env["VITE_GOOGLE_SITE_VERIFICATION"]),
            },
          ]
        : []),
    ],
    scripts: [
      { children: stripHostBadgeScript },
      { children: revealScript },
      {
        children:
          "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});",
      },
    ],
    links: [
      // Self-hosted fonts (@font-face in styles/base.css). Preload the two that paint the first screen.
      {
        rel: "preload",
        href: "/fonts/unbounded-latin-wght-normal.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: "/fonts/instrument-sans-latin-wght-normal.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const site = Route.useLoaderData();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const admin = pathname === "/admin" || pathname.startsWith("/admin/");
  // Remember the referrer and utm_* of the landing page before client navigation changes the URL.
  useEffect(() => {
    captureAttribution();
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <SiteProvider value={site}>
        {admin ? (
          // Required: nested routes render here. Removing <Outlet /> breaks all child routes.
          <Outlet />
        ) : (
          <>
            <PublicLayout>
              <Outlet />
            </PublicLayout>
            <ConsentBanner />
          </>
        )}
        <Toaster position={admin ? "top-right" : "bottom-right"} />
      </SiteProvider>
    </QueryClientProvider>
  );
}
