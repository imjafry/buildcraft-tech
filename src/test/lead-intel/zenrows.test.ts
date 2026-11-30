import { describe, expect, it, vi } from "vitest";
import {
  looksBlocked,
  zenrowsFetch,
  zenrowsUrl,
} from "@/lib/lead-intel/server/providers/zenrows.server";
import { ProviderError } from "@/lib/lead-intel/server/providers/http.server";
import { inspectWebsite } from "@/lib/lead-intel/server/inspect.server";
import { buildAudit } from "@/lib/lead-intel/server/audit.server";

const html = (title: string) =>
  `<!doctype html><html><head><title>${title}</title></head><body><h1>${title}</h1><a href="mailto:info@cafe.pt">mail</a></body></html>`;

describe("ZenRows adapter", () => {
  it("builds the request with only the options that are switched on", () => {
    const u = new URL(
      zenrowsUrl("https://cafe.pt/", "zr-key", { js_render: "true", proxy_country: "PT" }),
    );
    expect(u.origin + u.pathname).toBe("https://api.zenrows.com/v1/");
    expect(u.searchParams.get("apikey")).toBe("zr-key");
    expect(u.searchParams.get("url")).toBe("https://cafe.pt/");
    expect(u.searchParams.get("original_status")).toBe("true");
    expect(u.searchParams.get("js_render")).toBe("true");
    expect(u.searchParams.get("premium_proxy")).toBe("true");
    expect(u.searchParams.get("proxy_country")).toBe("pt");
    const plain = new URL(zenrowsUrl("https://cafe.pt/", "k", { js_render: "false" }));
    expect(plain.searchParams.has("js_render")).toBe(false);
    expect(plain.searchParams.has("premium_proxy")).toBe(false);
  });

  it("returns the page with the site's headers, final URL and credit cost", async () => {
    const f = vi.fn(
      async () =>
        new Response(html("Cafe"), {
          status: 200,
          headers: {
            "content-type": "text/html",
            "zr-final-url": "https://www.cafe.pt/",
            "zr-server": "nginx",
            "x-request-cost": "5",
          },
        }),
    );
    const r = await zenrowsFetch(
      "https://cafe.pt/",
      "zr-key",
      {},
      {
        fetchImpl: f as unknown as typeof fetch,
      },
    );
    expect(r.response.finalUrl).toBe("https://www.cafe.pt/");
    expect(r.response.headers["server"]).toBe("nginx");
    expect(r.response.body).toContain("Cafe");
    expect(r.credits).toBe(5);
  });

  it("maps exhausted credits to a key cool-down and never leaks the key", async () => {
    const f = vi.fn(
      async () => new Response("apikey=zr-secret-123 usage exceeded", { status: 402 }),
    );
    const err = await zenrowsFetch(
      "https://cafe.pt/",
      "zr-secret-123",
      {},
      {
        fetchImpl: f as unknown as typeof fetch,
      },
    ).catch((e) => e as ProviderError);
    expect(err).toBeInstanceOf(ProviderError);
    expect((err as ProviderError).kind).toBe("rate_limited");
    expect((err as ProviderError).message).not.toContain("zr-secret-123");
  });

  it("refuses private network targets", async () => {
    await expect(zenrowsFetch("http://127.0.0.1/admin", "k", {})).rejects.toThrow();
  });

  it("detects block pages and challenge statuses", () => {
    expect(looksBlocked(403, "", {})).toBe(true);
    expect(looksBlocked(200, "<title>Just a moment...</title>", {})).toBe(true);
    expect(looksBlocked(200, html("Real site"), {})).toBe(false);
  });
});

describe("inspection fallback", () => {
  const resolve = async () => ["93.184.216.34"];
  it("uses the scraping fallback when the site blocks the direct fetch", async () => {
    const direct = vi.fn(
      async () => new Response("<title>Just a moment...</title>", { status: 403 }),
    );
    const fallbackFetch = vi.fn(async (url: string) => ({
      via: "zenrows",
      response: {
        url,
        finalUrl: url,
        status: 200,
        ok: true,
        headers: { "content-type": "text/html" },
        body: html("Blocked Cafe"),
        truncated: false,
        chain: [{ url, status: 200 }],
        elapsedMs: 9000,
        bytes: 200,
      },
    }));
    const insp = await inspectWebsite("https://cafe.pt/", {
      resolve,
      fetchImpl: direct as unknown as typeof fetch,
      fallbackFetch,
    });
    expect(fallbackFetch).toHaveBeenCalledWith("https://cafe.pt/");
    expect(insp.reachable).toBe(true);
    expect(insp.fetchedVia).toBe("zenrows");
    expect(insp.analysis?.title).toBe("Blocked Cafe");
    // Proxy timing must not be reported as the site's speed.
    const audit = buildAudit(insp, null, {
      websiteUrl: "https://cafe.pt/",
      socialOnly: false,
      expectsBooking: false,
    });
    expect(audit.issues.some((i) => i.code === "slow_response")).toBe(false);
    expect(audit.metrics["response_ms"]).toBeNull();
  });

  it("does not call the fallback when the direct fetch works", async () => {
    const direct = vi.fn(
      async () =>
        new Response(html("Open Cafe"), {
          status: 200,
          headers: { "content-type": "text/html" },
        }),
    );
    const fallbackFetch = vi.fn();
    const insp = await inspectWebsite("https://cafe.pt/", {
      resolve,
      fetchImpl: direct as unknown as typeof fetch,
      fallbackFetch,
    });
    expect(fallbackFetch).not.toHaveBeenCalled();
    expect(insp.fetchedVia).toBeNull();
  });
});
