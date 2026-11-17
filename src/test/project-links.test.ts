import { describe, expect, it } from "vitest";
import { liveUrlLabel, liveUrlOrNull } from "@/lib/project-links";

describe("liveUrlOrNull", () => {
  it("returns null for empty or whitespace-only values", () => {
    expect(liveUrlOrNull("")).toBeNull();
    expect(liveUrlOrNull("   ")).toBeNull();
    expect(liveUrlOrNull(undefined)).toBeNull();
    expect(liveUrlOrNull(null)).toBeNull();
  });

  it("adds https when the editor value has no scheme", () => {
    expect(liveUrlOrNull("buildcraft.tech/work")).toBe("https://buildcraft.tech/work");
    expect(liveUrlOrNull("  www.example.com  ")).toBe("https://www.example.com/");
  });

  it("keeps a full http or https URL", () => {
    expect(liveUrlOrNull("https://example.com")).toBe("https://example.com/");
    expect(liveUrlOrNull("http://localhost:3000/app")).toBe("http://localhost:3000/app");
  });

  it("rejects values that are not a real web address", () => {
    expect(liveUrlOrNull("javascript:alert(1)")).toBeNull();
    expect(liveUrlOrNull("mailto:hello@buildcraft.tech")).toBeNull();
    expect(liveUrlOrNull("not a url")).toBeNull();
    expect(liveUrlOrNull("example")).toBeNull();
  });
});

describe("liveUrlLabel", () => {
  it("shows the host without www", () => {
    expect(liveUrlLabel("https://www.buildcraft.tech/work")).toBe("buildcraft.tech");
    expect(liveUrlLabel("https://app.example.com/x")).toBe("app.example.com");
  });
});
