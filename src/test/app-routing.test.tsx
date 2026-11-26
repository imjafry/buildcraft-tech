import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering.
describe("App routing", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  const leaf = (path: string) => router.matchRoutes(path).at(-1)?.routeId;
  it.each([
    ["/", "/"],
    ["/work", "/work/"],
    ["/work/some-project", "/work/$slug"],
    ["/services", "/services"],
    ["/process", "/process"],
    ["/about", "/about"],
    ["/contact", "/contact"],
    ["/privacy", "/privacy"],
    ["/24-hour-challenge", "/24-hour-challenge"],
    ["/admin", "/admin/"],
    ["/admin/login", "/admin_/login"],
    ["/admin/challenge/123", "/admin/challenge/$id"],
    ["/admin/portfolio/categories", "/admin/portfolio/categories"],
  ])("%s resolves to %s", (path, id) => {
    expect(leaf(path)).toBe(id);
    expect(leaf(path)).not.toBe(rootRouteId);
  });
});
