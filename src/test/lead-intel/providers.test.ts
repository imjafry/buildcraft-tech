import { describe, expect, it, vi } from "vitest";
import {
  AllProvidersFailedError,
  orderKeys,
  runWithFallback,
  type KeyRow,
  type ProviderRow,
  type RunnerStore,
  type UsageRecord,
} from "@/lib/lead-intel/server/providers/runner.server";
import { ProviderError } from "@/lib/lead-intel/server/providers/http.server";
import { llmComplete, parseJsonObject } from "@/lib/lead-intel/server/providers/llm.server";
import {
  overpassQuery,
  parseBrightDataMaps,
  parseOverpass,
  parsePlaces,
} from "@/lib/lead-intel/server/providers/discovery.server";

const key = (id: string, provider: string, extra: Partial<KeyRow> = {}): KeyRow => ({
  id,
  provider_id: provider,
  label: id,
  enabled: true,
  is_default: false,
  priority: 100,
  status: "ok",
  rate_limited_until: null,
  last_used_at: null,
  settings: {},
  ...extra,
});

function memoryStore(providers: ProviderRow[], keys: KeyRow[]) {
  const usage: UsageRecord[] = [];
  const keyPatches: Record<string, Record<string, unknown>[]> = {};
  const store: RunnerStore = {
    providers: async (ids) => providers.filter((p) => ids.includes(p.id)),
    keys: async (pid) => keys.filter((k) => k.provider_id === pid),
    secret: async (id) => `secret-${id}`,
    recordUsage: async (u) => void usage.push(u),
    updateKey: async (id, patch) => {
      (keyPatches[id] ??= []).push(patch);
      const k = keys.find((x) => x.id === id);
      if (k) Object.assign(k, patch);
    },
    updateProvider: async () => {},
  };
  return { store, usage, keyPatches };
}

const P = (id: string, extra: Partial<ProviderRow> = {}): ProviderRow => ({
  id,
  enabled: true,
  supported: true,
  priority: 1,
  settings: {},
  ...extra,
});
const noSleep = async () => {};

describe("key rotation and provider fallback", () => {
  it("prefers the default key, then priority, skipping disabled, revoked and cooling-down keys", () => {
    const now = Date.now();
    const ordered = orderKeys(
      [
        key("a", "x", { priority: 5 }),
        key("b", "x", { is_default: true, priority: 50 }),
        key("c", "x", { enabled: false }),
        key("d", "x", { status: "revoked" }),
        key("e", "x", { rate_limited_until: new Date(now + 60_000).toISOString() }),
        key("f", "x", { priority: 5, last_used_at: new Date(now - 1000).toISOString() }),
      ],
      "preferred",
      now,
    );
    expect(ordered.map((k) => k.id)).toEqual(["b", "a", "f"]);
    const rr = orderKeys(
      [
        key("a", "x", { is_default: true, last_used_at: new Date(now).toISOString() }),
        key("b", "x"),
      ],
      "round_robin",
      now,
    );
    expect(rr[0]!.id).toBe("b");
  });

  it("moves to the next key when one is rate limited and records a cool-down", async () => {
    const { store, usage, keyPatches } = memoryStore(
      [P("anthropic")],
      [key("k1", "anthropic", { is_default: true }), key("k2", "anthropic")],
    );
    const calls: string[] = [];
    const r = await runWithFallback({
      task: "personalization",
      order: ["anthropic"],
      store,
      sleep: noSleep,
      call: async ({ key: k, secret }) => {
        calls.push(k!.id);
        if (k!.id === "k1") throw new ProviderError("rate_limited", "429", 429, 30_000);
        return { value: `ok with ${secret}` };
      },
    });
    expect(r.value).toBe("ok with secret-k2");
    expect(r.keyId).toBe("k2");
    expect(calls).toEqual(["k1", "k2"]);
    expect(keyPatches["k1"]?.[0]?.["status"]).toBe("rate_limited");
    expect(usage.map((u) => u.outcome)).toEqual(["rate_limited", "success"]);
  });

  it("retries temporary outages with backoff, then falls back to the next provider", async () => {
    const { store } = memoryStore(
      [P("anthropic"), P("openai_compatible")],
      [key("a1", "anthropic"), key("o1", "openai_compatible")],
    );
    const sleep = vi.fn(async (_ms: number) => {});
    let anthropicCalls = 0;
    const r = await runWithFallback({
      task: "personalization",
      order: ["anthropic", "openai_compatible"],
      store,
      sleep,
      maxRetries: 2,
      baseDelayMs: 100,
      call: async ({ provider }) => {
        if (provider.id === "anthropic") {
          anthropicCalls++;
          throw new ProviderError("unavailable", "529 overloaded", 529);
        }
        return { value: "fallback" };
      },
    });
    expect(r.providerId).toBe("openai_compatible");
    expect(anthropicCalls).toBe(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep.mock.calls[1]![0]).toBeGreaterThanOrEqual(200);
  });

  it("marks keys with invalid credentials and fails clearly when nothing works", async () => {
    const { store, keyPatches } = memoryStore([P("gemini")], [key("g1", "gemini")]);
    await expect(
      runWithFallback({
        task: "qualification",
        order: ["gemini"],
        store,
        sleep: noSleep,
        call: async () => {
          throw new ProviderError("auth", "HTTP 401");
        },
      }),
    ).rejects.toBeInstanceOf(AllProvidersFailedError);
    expect(keyPatches["g1"]?.[0]?.["status"]).toBe("error");
  });

  it("switches providers purely from configuration (routing order)", async () => {
    const { store } = memoryStore(
      [P("anthropic"), P("gemini")],
      [key("a", "anthropic"), key("g", "gemini")],
    );
    const call = async ({ provider }: { provider: ProviderRow }) => ({ value: provider.id });
    expect(
      (await runWithFallback({ task: "t", order: ["gemini", "anthropic"], store, call })).value,
    ).toBe("gemini");
    expect(
      (await runWithFallback({ task: "t", order: ["anthropic", "gemini"], store, call })).value,
    ).toBe("anthropic");
  });

  it("skips disabled or unsupported providers and runs keyless public APIs", async () => {
    const { store } = memoryStore(
      [P("brightdata", { enabled: false }), P("muse_ai", { supported: false }), P("openstreetmap")],
      [],
    );
    const r = await runWithFallback({
      task: "discovery",
      order: ["brightdata", "muse_ai", "openstreetmap"],
      store,
      call: async ({ provider, secret }) => ({ value: `${provider.id}:${secret}` }),
    });
    expect(r.value).toBe("openstreetmap:null");
  });

  it("reports when no provider is configured", async () => {
    const { store } = memoryStore([P("anthropic")], []);
    await expect(
      runWithFallback({
        task: "personalization",
        order: ["anthropic"],
        store,
        call: async () => ({ value: 1 }),
      }),
    ).rejects.toThrow(/No enabled provider/);
  });
});

describe("LLM adapters", () => {
  const ok = (body: object) => new Response(JSON.stringify(body), { status: 200 });
  it("calls Anthropic Messages with the right headers", async () => {
    const f = vi.fn(async () =>
      ok({
        content: [{ type: "text", text: '{"a":1}' }],
        usage: { input_tokens: 10, output_tokens: 5 },
        model: "claude-x",
      }),
    );
    const r = await llmComplete(
      "anthropic",
      "sk-ant",
      { model: "claude-x" },
      { system: "s", user: "u", json: true },
      { fetchImpl: f as unknown as typeof fetch },
    );
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect((init.headers as Record<string, string>)["x-api-key"]).toBe("sk-ant");
    expect((init.headers as Record<string, string>)["anthropic-version"]).toBe("2023-06-01");
    expect(r.text).toBe('{"a":1}');
    expect(r.inputTokens + r.outputTokens).toBe(15);
  });
  it("calls OpenAI-compatible endpoints at a configurable base URL", async () => {
    const f = vi.fn(async () =>
      ok({
        choices: [{ message: { content: "hi" } }],
        usage: { prompt_tokens: 1, completion_tokens: 1 },
      }),
    );
    await llmComplete(
      "openai_compatible",
      "sk-x",
      { base_url: "https://openrouter.ai/api/v1/", model: "m" },
      { system: "s", user: "u", json: true },
      { fetchImpl: f as unknown as typeof fetch },
    );
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(JSON.parse(String(init.body)).response_format).toEqual({ type: "json_object" });
  });
  it("calls Gemini generateContent", async () => {
    const f = vi.fn(async () => ok({ candidates: [{ content: { parts: [{ text: "x" }] } }] }));
    await llmComplete(
      "gemini",
      "g-key",
      { model: "gemini-2.0-flash" },
      { system: "s", user: "u" },
      { fetchImpl: f as unknown as typeof fetch },
    );
    expect((f.mock.calls[0] as unknown as [string])[0]).toContain(
      "models/gemini-2.0-flash:generateContent",
    );
  });
  it("maps HTTP 429 to a rate-limit error with retry-after", async () => {
    const f = vi.fn(
      async () => new Response("slow down", { status: 429, headers: { "retry-after": "12" } }),
    );
    await expect(
      llmComplete(
        "anthropic",
        "k",
        {},
        { system: "s", user: "u" },
        { fetchImpl: f as unknown as typeof fetch },
      ),
    ).rejects.toMatchObject({ kind: "rate_limited", retryAfterMs: 12_000 });
  });
  it("parses JSON wrapped in code fences", () => {
    expect(parseJsonObject('```json\n{"subject":"Hi"}\n```')).toEqual({ subject: "Hi" });
  });
});

describe("discovery adapters", () => {
  const q = { countryCode: "PT", city: "Lisbon", industry: "restaurant", limit: 10 };
  it("builds an Overpass query scoped to the city and industry", () => {
    const s = overpassQuery(q);
    expect(s).toContain('area["ISO3166-1"="PT"]');
    expect(s).toContain('nwr["amenity"="restaurant"]["name"](area.a);');
    expect(overpassQuery({ ...q, industry: "barbershop" })).toContain(
      '["shop"="hairdresser"]["hairdresser"="barber"]',
    );
  });
  it("parses OpenStreetMap elements without inventing missing data", () => {
    const places = parseOverpass(
      {
        elements: [
          {
            type: "node",
            id: 1,
            lat: 38.7,
            lon: -9.1,
            tags: {
              name: "Tasca do Chico",
              amenity: "restaurant",
              "contact:email": "geral@tasca.pt",
              "contact:whatsapp": "+351911111111",
              "addr:street": "Rua A",
              "addr:housenumber": "5",
            },
          },
          {
            type: "way",
            id: 2,
            center: { lat: 1, lon: 2 },
            tags: { name: "Burger Chain", amenity: "restaurant", brand: "BurgerCo" },
          },
          { type: "node", id: 3, tags: { "disused:amenity": "restaurant", name: "Closed Place" } },
          { type: "node", id: 4, tags: { amenity: "restaurant" } },
        ],
      },
      q,
    );
    expect(places).toHaveLength(3);
    expect(places[0]).toMatchObject({
      email: "geral@tasca.pt",
      whatsapp: "+351911111111",
      website: "",
      sourceUrl: "https://www.openstreetmap.org/node/1",
    });
    expect(places[1]!.brand).toBe("BurgerCo");
    expect(places[2]!.operating).toBe("closed");
  });
  it("parses Google Places and Bright Data Maps results", () => {
    const g = parsePlaces(
      {
        places: [
          {
            id: "p1",
            displayName: { text: "Café Luz" },
            businessStatus: "OPERATIONAL",
            googleMapsUri: "https://maps.google.com/?cid=1",
            websiteUri: "https://cafeluz.wixsite.com/site",
          },
        ],
      },
      q,
    );
    expect(g[0]).toMatchObject({
      name: "Café Luz",
      operating: "operating",
      email: "",
      sourceType: "google_places",
    });
    const b = parseBrightDataMaps(
      {
        organic: [
          {
            title: "Barbearia Sol",
            address: "Rua B",
            phone: "+351 21",
            site: "http://barbeariasol.pt",
            map_link: "https://www.google.com/maps/place/x",
          },
          { title: "Gone", work_status: "Permanently closed" },
        ],
      },
      q,
    );
    expect(b[0]).toMatchObject({ website: "http://barbeariasol.pt", sourceType: "google_maps" });
    expect(b[1]!.operating).toBe("closed");
  });
});
