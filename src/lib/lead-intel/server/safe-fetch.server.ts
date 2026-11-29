/**
 * Outbound fetching of third-party websites with SSRF protection.
 *
 * - Only http(s) on standard ports; no credentials in URLs.
 * - Blocks localhost, internal TLDs and private / link-local / metadata IP ranges, both for IP
 *   literals and for every address the hostname resolves to (DNS-over-HTTPS lookup).
 * - Follows redirects manually and re-validates each hop (max 5).
 * - Enforces a timeout and a response size cap.
 *
 * On Cloudflare Workers, fetch cannot reach private networks anyway; these checks also protect
 * local development and any Node deployment.
 */

export class UnsafeUrlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeUrlError";
  }
}

const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".intranet",
  ".arpa",
];
const ALLOWED_PORTS = new Set(["", "80", "443", "8080", "8443"]);

function ipv4ToInt(ip: string) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255))
    return null;
  return ((parts[0]! << 24) >>> 0) + (parts[1]! << 16) + (parts[2]! << 8) + parts[3]!;
}

const V4_BLOCKED: [string, number][] = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function isPrivateIp(ip: string): boolean {
  const v = ip
    .trim()
    .replace(/^\[|\]$/g, "")
    .toLowerCase();
  if (v.includes(":")) {
    if (v === "::" || v === "::1") return true;
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v);
    if (mapped) return isPrivateIp(mapped[1]!);
    const first = parseInt(v.split(":")[0] || "0", 16);
    if ((first & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return true; // fe80::/10 link local
    if ((first & 0xff00) === 0xff00) return true; // multicast
    if (v.startsWith("64:ff9b:") || v.startsWith("2001:db8")) return true;
    return false;
  }
  const n = ipv4ToInt(v);
  if (n === null) return false;
  return V4_BLOCKED.some(([base, bits]) => {
    const b = ipv4ToInt(base)!;
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
    return (n & mask) === (b & mask);
  });
}

const isIpLiteral = (host: string) => /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":");

/** Synchronous checks on the URL itself. Throws UnsafeUrlError. */
export function assertSafeUrl(input: string | URL): URL {
  let url: URL;
  try {
    url = new URL(String(input));
  } catch {
    throw new UnsafeUrlError("Not a valid URL.");
  }
  if (!["http:", "https:"].includes(url.protocol))
    throw new UnsafeUrlError("Only http(s) URLs are allowed.");
  if (url.username || url.password)
    throw new UnsafeUrlError("URLs with credentials are not allowed.");
  if (!ALLOWED_PORTS.has(url.port)) throw new UnsafeUrlError(`Port ${url.port} is not allowed.`);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || BLOCKED_SUFFIXES.some((s) => host.endsWith(s)))
    throw new UnsafeUrlError("Internal hostnames are not allowed.");
  if (isIpLiteral(host)) {
    if (isPrivateIp(host)) throw new UnsafeUrlError("Private network addresses are not allowed.");
  } else if (!host.includes(".")) {
    throw new UnsafeUrlError("Single-label hostnames are not allowed.");
  }
  return url;
}

export type Resolver = (host: string) => Promise<string[]>;

/** DNS-over-HTTPS lookup of A and AAAA records. */
export const dohResolve: Resolver = async (host) => {
  const out: string[] = [];
  for (const type of ["A", "AAAA"]) {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
      {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) continue;
    const json = (await res.json()) as { Answer?: { type: number; data: string }[] };
    for (const a of json.Answer ?? []) if (a.type === 1 || a.type === 28) out.push(a.data);
  }
  return out;
};

export async function assertSafeHost(url: URL, resolve: Resolver = dohResolve) {
  const host = url.hostname.toLowerCase();
  if (isIpLiteral(host)) return;
  const ips = await resolve(host);
  if (!ips.length) throw new UnsafeUrlError(`The domain ${host} does not resolve.`);
  if (ips.some(isPrivateIp))
    throw new UnsafeUrlError(`The domain ${host} points to a private network address.`);
}

export interface SafeResponse {
  url: string;
  finalUrl: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
  truncated: boolean;
  chain: { url: string; status: number }[];
  elapsedMs: number;
  bytes: number;
}

export interface SafeFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  resolve?: Resolver;
  fetchImpl?: typeof fetch;
  method?: "GET" | "HEAD";
}

export const USER_AGENT =
  "Mozilla/5.0 (compatible; BuildCraftSiteAudit/1.0; +https://buildcraft.tech) AppleWebKit/537.36 (KHTML, like Gecko)";

export async function safeFetch(input: string, opts: SafeFetchOptions = {}): Promise<SafeResponse> {
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const maxBytes = opts.maxBytes ?? 1_500_000;
  const maxRedirects = opts.maxRedirects ?? 5;
  const doFetch = opts.fetchImpl ?? fetch;
  const started = Date.now();
  const chain: { url: string; status: number }[] = [];
  let current = assertSafeUrl(input);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertSafeHost(current, opts.resolve);
    const remaining = timeoutMs - (Date.now() - started);
    if (remaining <= 0) throw new Error("Timed out");
    const res = await doFetch(current.toString(), {
      method: opts.method ?? "GET",
      redirect: "manual",
      headers: {
        "user-agent": USER_AGENT,
        accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
      },
      signal: AbortSignal.timeout(remaining),
    });
    chain.push({ url: current.toString(), status: res.status });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const next = new URL(res.headers.get("location")!, current);
      current = assertSafeUrl(next);
      await res.body?.cancel().catch(() => {});
      continue;
    }
    const headers: Record<string, string> = {};
    res.headers.forEach((v, k) => (headers[k] = v));
    let body = "";
    let bytes = 0;
    let truncated = false;
    if (opts.method !== "HEAD" && res.body) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) {
          truncated = true;
          await reader.cancel().catch(() => {});
          break;
        }
        chunks.push(value);
      }
      const all = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0));
      let o = 0;
      for (const c of chunks) {
        all.set(c, o);
        o += c.byteLength;
      }
      body = new TextDecoder("utf-8", { fatal: false }).decode(all);
    }
    return {
      url: input,
      finalUrl: current.toString(),
      status: res.status,
      ok: res.ok,
      headers,
      body,
      truncated,
      chain,
      elapsedMs: Date.now() - started,
      bytes,
    };
  }
  throw new Error("Too many redirects");
}

/** Normalises user/website-supplied addresses: adds a scheme, strips tracking and fragments. */
export function normalizeWebsite(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    u.hash = "";
    for (const k of [...u.searchParams.keys()])
      if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch {
    return "";
  }
}

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}
