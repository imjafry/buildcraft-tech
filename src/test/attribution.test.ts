import { describe, expect, it, vi } from "vitest";

describe("captureAttribution", () => {
  it("keeps only the referrer host, utm_* values and the landing path", async () => {
    vi.resetModules();
    window.history.replaceState({}, "", "/about?utm_source=chatgpt.com&utm_medium=referral&x=1");
    Object.defineProperty(document, "referrer", {
      value: "https://chatgpt.com/c/private-conversation-id",
      configurable: true,
    });
    const { captureAttribution, getAttribution } = await import("@/lib/attribution");
    const first = captureAttribution();
    expect(first).toEqual({
      referrer: "chatgpt.com",
      utm_source: "chatgpt.com",
      utm_medium: "referral",
      landing_path: "/about",
    });
    // Later navigation doesn't change what was captured for this visit.
    window.history.replaceState({}, "", "/contact");
    expect(getAttribution()).toBe(first);
  });

  it("ignores same-site referrers", async () => {
    vi.resetModules();
    window.history.replaceState({}, "", "/contact");
    Object.defineProperty(document, "referrer", {
      value: `${window.location.origin}/work`,
      configurable: true,
    });
    const { captureAttribution } = await import("@/lib/attribution");
    expect(captureAttribution()).toEqual({ landing_path: "/contact" });
  });
});
