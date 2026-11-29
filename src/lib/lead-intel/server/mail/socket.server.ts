/**
 * Minimal TCP/TLS connection used by the SMTP and IMAP clients. Works on Cloudflare Workers
 * (cloudflare:sockets, used in production) and on Node (node:tls/node:net, used in local dev
 * and tests). Hosts are checked against private networks before connecting.
 */
import {
  assertSafeHost,
  dohResolve,
  isPrivateIp,
  UnsafeUrlError,
  type Resolver,
} from "../safe-fetch.server";

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timed out")), ms);
    p.then(
      (v) => (clearTimeout(t), resolve(v)),
      (e) => (clearTimeout(t), reject(e)),
    );
  });
}

export type Security = "tls" | "starttls";

export interface RawConn {
  write(data: Uint8Array): Promise<void>;
  /** Resolves with the next chunk, or null when the connection is closed. */
  read(): Promise<Uint8Array | null>;
  /** Upgrades a plain connection to TLS (STARTTLS). */
  startTls(servername: string): Promise<RawConn>;
  close(): Promise<void>;
}

export type ConnFactory = (
  host: string,
  port: number,
  security: Security,
  timeoutMs: number,
) => Promise<RawConn>;

export const ALLOWED_MAIL_PORTS = new Set([465, 587, 2525, 993, 143]);

const isWorkers = () =>
  (globalThis as { navigator?: { userAgent?: string } }).navigator?.userAgent ===
  "Cloudflare-Workers";

// ------------------------------------------------------------------ Node
export async function nodeConn(
  host: string,
  port: number,
  security: Security,
  timeoutMs: number,
): Promise<RawConn> {
  const tlsMod = "node:tls";
  const netMod = "node:net";
  const tls = (await import(/* @vite-ignore */ tlsMod)) as typeof import("node:tls");
  const net = (await import(/* @vite-ignore */ netMod)) as typeof import("node:net");
  type Sock = import("node:net").Socket;
  const wrap = (socket: Sock): RawConn => {
    const queue: (Uint8Array | null)[] = [];
    const waiters: ((v: Uint8Array | null) => void)[] = [];
    let failed: Error | null = null;
    const push = (v: Uint8Array | null) => {
      const w = waiters.shift();
      if (w) w(v);
      else queue.push(v);
    };
    const onData = (d: Buffer) => push(new Uint8Array(d));
    const onEnd = () => push(null);
    const onError = (e: Error) => {
      failed = e;
      push(null);
    };
    socket.on("data", onData);
    socket.on("end", onEnd);
    socket.on("close", onEnd);
    socket.on("error", onError);
    socket.setTimeout(timeoutMs, () => socket.destroy(new Error("Connection timed out")));
    return {
      write: (data) =>
        new Promise((resolve, reject) =>
          socket.write(data, (err) => (err ? reject(err) : resolve())),
        ),
      read: async () => {
        if (queue.length) return queue.shift()!;
        if (failed) throw failed;
        const v = await new Promise<Uint8Array | null>((r) => waiters.push(r));
        if (v === null && failed) throw failed;
        return v;
      },
      startTls: async (servername) => {
        socket.off("data", onData);
        socket.off("end", onEnd);
        socket.off("close", onEnd);
        socket.off("error", onError);
        const secure = await new Promise<Sock>((resolve, reject) => {
          const s = tls.connect({ socket, servername }, () => resolve(s));
          s.once("error", reject);
        });
        return wrap(secure);
      },
      close: async () => {
        socket.end();
        socket.destroy();
      },
    };
  };
  // Resolve every address ourselves and try them one by one. Node's built-in
  // "happy eyeballs" (autoSelectFamily) gives each address only 250 ms, which can stall
  // on slow or long-distance links; a per-address timeout is more predictable.
  const dnsMod = "node:dns";
  const dns = (await import(/* @vite-ignore */ dnsMod)) as typeof import("node:dns");
  let addrs: { address: string; family: number }[];
  if (net.isIP(host)) addrs = [{ address: host, family: net.isIP(host) }];
  else {
    // Mail hosts can publish dozens of A records (Amelu's has 60+), which overflows a
    // UDP DNS reply. Many home routers can't handle the TCP retry, so the OS resolver
    // (getaddrinfo) hangs or says ENOTFOUND. Use c-ares (dns.resolve*, retries over TCP)
    // first, then DNS-over-HTTPS, and only then the OS resolver.
    const errors: string[] = [];
    const resolvers: [string, () => Promise<string[]>][] = [
      [
        "dns",
        async () => {
          const r = new dns.promises.Resolver({ timeout: 4_000, tries: 2 });
          const v4 = await r.resolve4(host).catch(() => [] as string[]);
          return v4.length ? v4 : await r.resolve6(host);
        },
      ],
      ["DNS-over-HTTPS", () => dohResolve(host)],
      [
        "system resolver",
        async () => (await dns.promises.lookup(host, { all: true })).map((a) => a.address),
      ],
    ];
    let ips: string[] = [];
    for (const [name, fn] of resolvers) {
      try {
        ips = (await withTimeout(fn(), 8_000)).filter((ip) => !isPrivateIp(ip));
        if (ips.length) break;
        errors.push(`${name}: no addresses`);
      } catch (e) {
        errors.push(`${name}: ${(e as Error).message}`);
      }
    }
    if (!ips.length) throw new Error(`Could not resolve ${host} (${errors.join("; ")})`);
    addrs = ips.map((address) => ({ address, family: net.isIP(address) }));
    // Prefer IPv4: many home networks advertise IPv6 without routing it.
    addrs.sort((a, b) => a.family - b.family);
  }
  const perAttempt = Math.max(4_000, Math.floor(timeoutMs / Math.min(addrs.length, 3)));
  const attempt = (address: string) =>
    new Promise<Sock>((resolve, reject) => {
      let stage = "TCP connect";
      const s: Sock = net.connect({ host: address, port, autoSelectFamily: false });
      const timer = setTimeout(() => {
        s.destroy();
        reject(new Error(`${stage} to ${address}:${port} timed out`));
      }, perAttempt);
      s.once("error", (e) => {
        clearTimeout(timer);
        reject(new Error(`${stage} to ${address}:${port} failed: ${e.message}`));
      });
      s.once("connect", () => {
        if (security !== "tls") {
          clearTimeout(timer);
          return resolve(s);
        }
        stage = "TLS handshake";
        const t = tls.connect({ socket: s, servername: host }, () => {
          clearTimeout(timer);
          resolve(t);
        });
        t.once("error", (e) => {
          clearTimeout(timer);
          reject(new Error(`${stage} with ${address}:${port} failed: ${e.message}`));
        });
      });
    });
  const failures: string[] = [];
  for (const a of addrs.slice(0, 3)) {
    try {
      const socket = await attempt(a.address);
      socket.setTimeout(timeoutMs, () => socket.destroy(new Error("Connection timed out")));
      return wrap(socket);
    } catch (e) {
      failures.push((e as Error).message);
    }
  }
  throw new Error(
    failures.join("; ") +
      ` — check that outgoing port ${port} isn't blocked by your network, firewall or VPN.`,
  );
}

// ------------------------------------------------------------------ Cloudflare Workers
interface CfSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  opened: Promise<unknown>;
  startTls(): CfSocket;
  close(): Promise<void>;
}

async function workersConn(host: string, port: number, security: Security): Promise<RawConn> {
  const modName = "cloudflare:sockets";
  const { connect } = (await import(/* @vite-ignore */ modName)) as {
    connect: (
      addr: { hostname: string; port: number },
      opts: { secureTransport: "on" | "starttls" | "off"; allowHalfOpen: boolean },
    ) => CfSocket;
  };
  const wrap = (socket: CfSocket): RawConn => {
    const reader = socket.readable.getReader();
    const writer = socket.writable.getWriter();
    return {
      write: async (data) => writer.write(data),
      read: async () => {
        const { done, value } = await reader.read();
        return done ? null : (value ?? new Uint8Array());
      },
      startTls: async () => {
        reader.releaseLock();
        writer.releaseLock();
        const secure = socket.startTls();
        await secure.opened;
        return wrap(secure);
      },
      close: async () => {
        try {
          await socket.close();
        } catch {
          /* already closed */
        }
      },
    };
  };
  const socket = connect(
    { hostname: host, port },
    { secureTransport: security === "tls" ? "on" : "starttls", allowHalfOpen: false },
  );
  await socket.opened;
  return wrap(socket);
}

let factoryOverride: ConnFactory | null = null;
/** Tests inject a scripted connection. */
export function setConnFactory(f: ConnFactory | null) {
  factoryOverride = f;
}

export async function assertSafeMailHost(host: string, port: number, resolve?: Resolver) {
  const h = host.trim().toLowerCase();
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) && !/^\d+\.\d+\.\d+\.\d+$/.test(h))
    throw new UnsafeUrlError("Enter a valid mail server hostname.");
  if (!ALLOWED_MAIL_PORTS.has(port))
    throw new UnsafeUrlError(`Port ${port} is not allowed for mail.`);
  if (isPrivateIp(h)) throw new UnsafeUrlError("Private network addresses are not allowed.");
  await assertSafeHost(new URL(`https://${h}/`), resolve);
}

export async function openConn(
  host: string,
  port: number,
  security: Security,
  timeoutMs = 20_000,
): Promise<RawConn> {
  if (factoryOverride) return factoryOverride(host, port, security, timeoutMs);
  await assertSafeMailHost(host, port);
  return isWorkers()
    ? workersConn(host, port, security)
    : nodeConn(host, port, security, timeoutMs);
}

// ------------------------------------------------------------------ line reader
const enc = new TextEncoder();
const dec = new TextDecoder();

export class LineReader {
  private buf = new Uint8Array(0);
  constructor(
    public conn: RawConn,
    private timeoutMs = 20_000,
  ) {}

  private async fill() {
    const chunk = await Promise.race([
      this.conn.read(),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error("The mail server did not respond in time.")),
          this.timeoutMs,
        ),
      ),
    ]);
    if (chunk === null) throw new Error("The mail server closed the connection.");
    const next = new Uint8Array(this.buf.length + chunk.length);
    next.set(this.buf);
    next.set(chunk, this.buf.length);
    this.buf = next;
  }

  async readLine(): Promise<string> {
    for (;;) {
      const i = this.buf.indexOf(10);
      if (i >= 0) {
        const line = this.buf.slice(0, i);
        this.buf = this.buf.slice(i + 1);
        return dec.decode(line).replace(/\r$/, "");
      }
      if (this.buf.length > 1_000_000) throw new Error("Mail server line too long.");
      await this.fill();
    }
  }

  async readBytes(n: number): Promise<Uint8Array> {
    while (this.buf.length < n) await this.fill();
    const out = this.buf.slice(0, n);
    this.buf = this.buf.slice(n);
    return out;
  }

  async write(text: string | Uint8Array) {
    await this.conn.write(typeof text === "string" ? enc.encode(text) : text);
  }

  /** Swap the underlying connection after STARTTLS (buffer must be empty). */
  replace(conn: RawConn) {
    this.conn = conn;
    this.buf = new Uint8Array(0);
  }
}
