/**
 * Business discovery adapters. Each returns RawPlace records with the source URL that proves the
 * listing exists. Nothing is invented: missing fields stay empty.
 */
import { industryById, countryByCode } from "../../constants";
import { ProviderError, providerJson, providerFetch, type HttpOptions } from "./http.server";

export interface RawPlace {
  name: string;
  address: string;
  city: string;
  countryCode: string;
  lat: number | null;
  lng: number | null;
  website: string;
  phone: string;
  email: string;
  whatsapp: string;
  category: string;
  brand: string;
  operating: "operating" | "closed" | "unknown";
  sourceUrl: string;
  sourceType: "openstreetmap" | "google_places" | "google_maps";
  externalId: string;
  socials: Record<string, string>;
}

export interface DiscoverQuery {
  countryCode: string;
  city: string;
  industry: string;
  limit: number;
}

export const DISCOVERY_PROVIDERS = new Set(["openstreetmap", "google_places", "brightdata"]);

const SOCIAL_HOSTS: Record<string, string> = {
  "facebook.com": "facebook",
  "instagram.com": "instagram",
  "tiktok.com": "tiktok",
  "linkedin.com": "linkedin",
  "x.com": "x",
  "twitter.com": "x",
  "youtube.com": "youtube",
  "tripadvisor.": "tripadvisor",
};

export function socialKind(url: string): string | null {
  try {
    const h = new URL(url).hostname.replace(/^www\.|^m\./, "");
    for (const [k, v] of Object.entries(SOCIAL_HOSTS))
      if (h === k || h.endsWith(`.${k}`) || h.startsWith(k)) return v;
  } catch {
    /* ignore */
  }
  return null;
}

// --------------------------------------------------------------- OpenStreetMap (Overpass)
const esc = (s: string) => s.replace(/[\\"]/g, "\\$&");

export function overpassQuery(q: DiscoverQuery) {
  const ind = industryById(q.industry);
  if (!ind) throw new ProviderError("bad_request", `Unknown industry ${q.industry}`);
  if (!q.city) throw new ProviderError("bad_request", "OpenStreetMap search needs a city.");
  const city = esc(q.city.toLowerCase());
  // Each entry is one or more key=value pairs joined by "&" (all must match); value "*" means any.
  const body = ind.osm
    .map((t) => {
      const parts = t.split("&").map((pair) => {
        const [k, v] = pair.split("=");
        return v === "*" ? `["${esc(k!)}"]` : `["${esc(k!)}"="${esc(v!)}"]`;
      });
      return `nwr${parts.join("")}["name"](area.a);`;
    })
    .join("\n  ");
  return `[out:json][timeout:60];
area["ISO3166-1"="${q.countryCode.toUpperCase()}"][admin_level=2]->.c;
area[~"^name(:en)?$"~"^${city}$",i][boundary=administrative](area.c)->.a;
(
  ${body}
);
out center tags ${Math.min(400, Math.max(20, q.limit * 4))};`;
}

interface OsmElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export function parseOverpass(json: { elements?: OsmElement[] }, q: DiscoverQuery): RawPlace[] {
  const out: RawPlace[] = [];
  for (const el of json.elements ?? []) {
    const t = el.tags ?? {};
    if (!t["name"]) continue;
    const closed =
      Object.keys(t).some((k) => /^(disused|abandoned|was|demolished):/.test(k)) ||
      t["opening_hours"] === "closed" ||
      t["opening_hours"] === "off";
    const website = t["website"] || t["contact:website"] || t["url"] || "";
    const socials: Record<string, string> = {};
    for (const k of ["facebook", "instagram", "tiktok", "twitter", "youtube"]) {
      const v = t[`contact:${k}`] || t[k];
      if (v) socials[k] = v.startsWith("http") ? v : `https://${k}.com/${v.replace(/^@/, "")}`;
    }
    const addr = [
      [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "),
      [t["addr:postcode"], t["addr:city"]].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ");
    out.push({
      name: t["name"],
      address: addr,
      city: t["addr:city"] || q.city,
      countryCode: q.countryCode.toUpperCase(),
      lat: el.lat ?? el.center?.lat ?? null,
      lng: el.lon ?? el.center?.lon ?? null,
      website,
      phone: t["phone"] || t["contact:phone"] || "",
      email: t["email"] || t["contact:email"] || "",
      whatsapp: t["contact:whatsapp"] || t["whatsapp"] || "",
      category:
        t["amenity"] ||
        t["shop"] ||
        t["tourism"] ||
        t["craft"] ||
        t["leisure"] ||
        t["healthcare"] ||
        "",
      brand: t["brand"] || t["brand:wikidata"] || t["operator:wikidata"] || "",
      operating: closed ? "closed" : "unknown",
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      sourceType: "openstreetmap",
      externalId: `osm:${el.type}/${el.id}`,
      socials,
    });
  }
  return out;
}

async function discoverOsm(q: DiscoverQuery, settings: Record<string, unknown>, http: HttpOptions) {
  const endpoint =
    typeof settings["endpoint"] === "string"
      ? settings["endpoint"]
      : "https://overpass-api.de/api/interpreter";
  const json = await providerJson<{ elements?: OsmElement[] }>(
    endpoint,
    {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        "user-agent": "BuildCraft lead research (buildcraft.tech)",
      },
      body: `data=${encodeURIComponent(overpassQuery(q))}`,
    },
    { timeoutMs: 75_000, ...http },
  );
  return parseOverpass(json, q);
}

// --------------------------------------------------------------- Google Places API (New)
interface PlacesResponse {
  places?: {
    id?: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    websiteUri?: string;
    internationalPhoneNumber?: string;
    nationalPhoneNumber?: string;
    businessStatus?: string;
    googleMapsUri?: string;
    primaryType?: string;
    addressComponents?: { longText?: string; types?: string[] }[];
  }[];
  nextPageToken?: string;
}

export function parsePlaces(json: PlacesResponse, q: DiscoverQuery): RawPlace[] {
  return (json.places ?? [])
    .filter((p) => p.displayName?.text)
    .map((p) => {
      const city =
        p.addressComponents?.find((c) => c.types?.includes("locality"))?.longText ?? q.city;
      const website = p.websiteUri ?? "";
      return {
        name: p.displayName!.text!,
        address: p.formattedAddress ?? "",
        city,
        countryCode: q.countryCode.toUpperCase(),
        lat: p.location?.latitude ?? null,
        lng: p.location?.longitude ?? null,
        website,
        phone: p.internationalPhoneNumber ?? p.nationalPhoneNumber ?? "",
        email: "",
        whatsapp: "",
        category: p.primaryType ?? "",
        brand: "",
        operating:
          p.businessStatus === "OPERATIONAL"
            ? "operating"
            : p.businessStatus === "CLOSED_PERMANENTLY" || p.businessStatus === "CLOSED_TEMPORARILY"
              ? "closed"
              : "unknown",
        sourceUrl: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
        sourceType: "google_places",
        externalId: `gplace:${p.id}`,
        socials: {},
      } satisfies RawPlace;
    });
}

async function discoverPlaces(q: DiscoverQuery, secret: string, http: HttpOptions) {
  const ind = industryById(q.industry);
  const country = countryByCode(q.countryCode)?.name ?? q.countryCode;
  const out: RawPlace[] = [];
  let pageToken: string | undefined;
  for (let page = 0; page < 3 && out.length < q.limit * 2; page++) {
    const json = await providerJson<PlacesResponse>(
      "https://places.googleapis.com/v1/places:searchText",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": secret,
          "x-goog-fieldmask":
            "places.id,places.displayName,places.formattedAddress,places.location,places.websiteUri,places.internationalPhoneNumber,places.nationalPhoneNumber,places.businessStatus,places.googleMapsUri,places.primaryType,places.addressComponents,nextPageToken",
        },
        body: JSON.stringify({
          textQuery: `${ind?.query ?? q.industry} in ${q.city ? `${q.city}, ` : ""}${country}`,
          regionCode: q.countryCode.toUpperCase(),
          pageSize: 20,
          ...(pageToken ? { pageToken } : {}),
        }),
      },
      { timeoutMs: 20_000, ...http, secrets: [secret] },
    );
    out.push(...parsePlaces(json, q));
    pageToken = json.nextPageToken;
    if (!pageToken) break;
  }
  return out;
}

// --------------------------------------------------------------- Bright Data SERP API (Google Maps)
type Loose = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");

export function parseBrightDataMaps(json: Loose, q: DiscoverQuery): RawPlace[] {
  const list = (json["organic"] ??
    json["results"] ??
    json["places"] ??
    json["local_results"] ??
    []) as Loose[];
  if (!Array.isArray(list)) return [];
  return list
    .filter((r) => s(r["title"]) || s(r["name"]))
    .map((r) => {
      const cat = r["category"];
      const category = Array.isArray(cat)
        ? s((cat[0] as Loose)?.["title"] ?? cat[0])
        : s(cat) || s(r["type"]);
      const status =
        `${s(r["work_status"])} ${s(r["business_status"])} ${s(r["status"])}`.toLowerCase();
      const closed =
        /permanently closed|temporarily closed|closed_permanently/.test(status) ||
        r["permanently_closed"] === true;
      const website = s(r["site"]) || s(r["website"]) || s(r["domain"]);
      const link = s(r["map_link"]) || s(r["link"]) || s(r["url"]);
      const lat = typeof r["latitude"] === "number" ? (r["latitude"] as number) : null;
      const lng = typeof r["longitude"] === "number" ? (r["longitude"] as number) : null;
      const id = s(r["fid"]) || s(r["cid"]) || s(r["place_id"]) || s(r["map_id"]) || link;
      return {
        name: s(r["title"]) || s(r["name"]),
        address: s(r["address"]),
        city: q.city,
        countryCode: q.countryCode.toUpperCase(),
        lat,
        lng,
        website: website && !/google\.com\/maps/.test(website) ? website : "",
        phone: s(r["phone"]),
        email: "",
        whatsapp: "",
        category,
        brand: "",
        operating: closed ? "closed" : "unknown",
        sourceUrl: link.startsWith("http")
          ? link
          : `https://www.google.com/maps/search/${encodeURIComponent(s(r["title"]) + " " + q.city)}`,
        sourceType: "google_maps",
        externalId: `gmaps:${id}`,
        socials: {},
      } satisfies RawPlace;
    });
}

async function discoverBrightData(
  q: DiscoverQuery,
  secret: string,
  settings: Record<string, unknown>,
  http: HttpOptions,
) {
  const ind = industryById(q.industry);
  const zone =
    typeof settings["zone"] === "string" && settings["zone"] ? settings["zone"] : "serp_api1";
  const country = countryByCode(q.countryCode)?.name ?? q.countryCode;
  const term = encodeURIComponent(`${ind?.query ?? q.industry} ${q.city} ${country}`).replace(
    /%20/g,
    "+",
  );
  const res = await providerFetch(
    "https://api.brightdata.com/request",
    {
      method: "POST",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      body: JSON.stringify({
        zone,
        url: `https://www.google.com/maps/search/${term}/?hl=en&gl=${q.countryCode.toLowerCase()}&brd_json=1`,
        format: "raw",
      }),
    },
    { timeoutMs: 60_000, ...http, secrets: [secret] },
  );
  const text = await res.text();
  let json: Loose;
  try {
    json = JSON.parse(text) as Loose;
  } catch {
    throw new ProviderError(
      "bad_request",
      "Bright Data did not return parsed JSON. Check that the zone is a SERP API zone.",
    );
  }
  return parseBrightDataMaps(json, q);
}

export async function discover(
  providerId: string,
  secret: string | null,
  settings: Record<string, unknown>,
  q: DiscoverQuery,
  http: HttpOptions = {},
): Promise<RawPlace[]> {
  if (providerId === "openstreetmap") return discoverOsm(q, settings, http);
  if (!secret) throw new ProviderError("auth", "An API key is required.");
  if (providerId === "google_places") return discoverPlaces(q, secret, http);
  if (providerId === "brightdata") return discoverBrightData(q, secret, settings, http);
  throw new ProviderError("unsupported", `${providerId} cannot discover businesses.`);
}

/** Minimal authenticated call for "Test connection". */
export async function discoveryTest(
  providerId: string,
  secret: string | null,
  settings: Record<string, unknown>,
  http: HttpOptions = {},
) {
  if (providerId === "openstreetmap") {
    const endpoint =
      typeof settings["endpoint"] === "string"
        ? settings["endpoint"]
        : "https://overpass-api.de/api/interpreter";
    const status = endpoint.replace(/interpreter$/, "status");
    const res = await providerFetch(status, {}, { timeoutMs: 15_000, ...http });
    return `Reachable. ${(await res.text()).split("\n").slice(0, 3).join(" ")}`;
  }
  if (!secret) throw new ProviderError("auth", "An API key is required.");
  if (providerId === "google_places") {
    const places = await discoverPlaces(
      { countryCode: "PT", city: "Lisbon", industry: "cafe", limit: 1 },
      secret,
      http,
    );
    return `Connected. Test search returned ${places.length} places.`;
  }
  if (providerId === "brightdata") {
    const res = await providerFetch(
      "https://api.brightdata.com/zone/get_active_zones",
      { headers: { authorization: `Bearer ${secret}` } },
      { timeoutMs: 15_000, ...http, secrets: [secret] },
    );
    const zones = (await res.json().catch(() => [])) as { name?: string; type?: string }[];
    const zone = typeof settings["zone"] === "string" ? settings["zone"] : "";
    const names = Array.isArray(zones) ? zones.map((z) => z.name).filter(Boolean) : [];
    if (zone && names.length && !names.includes(zone))
      throw new ProviderError(
        "bad_request",
        `Connected, but zone "${zone}" is not active. Active zones: ${names.join(", ")}`,
      );
    return `Connected. Active zones: ${names.join(", ") || "none reported"}.`;
  }
  throw new ProviderError("unsupported", `${providerId} cannot discover businesses.`);
}
