/**
 * Small SMTP submission client (RFC 5321/6409): implicit TLS (465) or STARTTLS (587/2525),
 * AUTH PLAIN/LOGIN, one message per session. Only a 250 reply to the message data counts as
 * accepted — nothing is recorded as sent before that.
 */
import { ProviderError } from "../providers/http.server";
import { LineReader, openConn, type Security } from "./socket.server";

export interface SmtpConfig {
  host: string;
  port: number;
  security: Security;
  username: string;
  password: string;
  heloName?: string;
  timeoutMs?: number;
}

export class SmtpError extends ProviderError {
  constructor(
    public code: number,
    message: string,
    public recipientRejected = false,
  ) {
    super(
      code >= 500
        ? code === 535 || code === 534 || code === 530
          ? "auth"
          : "bad_request"
        : "unavailable",
      message,
      code,
    );
    this.name = "SmtpError";
  }
}

interface Reply {
  code: number;
  lines: string[];
}

async function readReply(r: LineReader): Promise<Reply> {
  const lines: string[] = [];
  for (;;) {
    const line = await r.readLine();
    lines.push(line.slice(4));
    if (!/^\d{3}[- ]/.test(line))
      throw new SmtpError(500, `Unexpected SMTP response: ${line.slice(0, 120)}`);
    if (line[3] === " ") return { code: Number(line.slice(0, 3)), lines };
  }
}

async function cmd(r: LineReader, line: string, expect: number[], what: string) {
  await r.write(`${line}\r\n`);
  const rep = await readReply(r);
  if (!expect.includes(rep.code)) {
    const text = rep.lines.join(" ").slice(0, 300);
    throw new SmtpError(
      rep.code,
      `${what} failed (${rep.code}): ${text}`,
      what === "RCPT TO" && rep.code >= 500,
    );
  }
  return rep;
}

const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));

const cleanAddr = (a: string) => {
  const v = a.trim();
  if (!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(v))
    throw new SmtpError(553, `Invalid address: ${v.slice(0, 80)}`, true);
  return v;
};

/** Escapes lines that start with "." and normalises line endings to CRLF. */
export function dotStuff(raw: string) {
  return raw
    .replace(/\r?\n/g, "\r\n")
    .split("\r\n")
    .map((l) => (l.startsWith(".") ? `.${l}` : l))
    .join("\r\n");
}

async function session<T>(cfg: SmtpConfig, fn: (r: LineReader) => Promise<T>): Promise<T> {
  const timeout = cfg.timeoutMs ?? 25_000;
  let conn;
  try {
    conn = await openConn(cfg.host, cfg.port, cfg.security, timeout);
  } catch (error) {
    if (error instanceof ProviderError) throw error;
    throw new ProviderError(
      "unavailable",
      `Could not connect to ${cfg.host}:${cfg.port}: ${(error as Error).message}`,
    );
  }
  const r = new LineReader(conn, timeout);
  const helo = cfg.heloName || "buildcraft.tech";
  try {
    const greet = await readReply(r);
    if (greet.code !== 220)
      throw new SmtpError(greet.code, `Server greeting: ${greet.lines.join(" ")}`);
    let ehlo = await cmd(r, `EHLO ${helo}`, [250], "EHLO");
    if (cfg.security === "starttls") {
      if (!ehlo.lines.some((l) => /^STARTTLS/i.test(l)))
        throw new SmtpError(
          530,
          "The server does not offer STARTTLS on this port. Use port 465 with TLS.",
        );
      await cmd(r, "STARTTLS", [220], "STARTTLS");
      r.replace(await r.conn.startTls(cfg.host));
      ehlo = await cmd(r, `EHLO ${helo}`, [250], "EHLO");
    }
    const auth = ehlo.lines.find((l) => /^AUTH[ =]/i.test(l)) ?? "";
    if (/PLAIN/i.test(auth) || !/LOGIN/i.test(auth)) {
      await cmd(
        r,
        `AUTH PLAIN ${b64(`\u0000${cfg.username}\u0000${cfg.password}`)}`,
        [235],
        "Authentication",
      );
    } else {
      await cmd(r, "AUTH LOGIN", [334], "Authentication");
      await cmd(r, b64(cfg.username), [334], "Authentication");
      await cmd(r, b64(cfg.password), [235], "Authentication");
    }
    const out = await fn(r);
    try {
      await r.write("QUIT\r\n");
    } catch {
      /* ignore */
    }
    return out;
  } finally {
    await conn.close().catch(() => {});
  }
}

/** Connects and authenticates without sending anything. */
export async function smtpVerify(cfg: SmtpConfig) {
  await session(cfg, async () => undefined);
  return `SMTP login to ${cfg.host}:${cfg.port} succeeded.`;
}

export async function smtpSend(
  cfg: SmtpConfig,
  envelope: { from: string; to: string[] },
  raw: string,
) {
  return session(cfg, async (r) => {
    await cmd(r, `MAIL FROM:<${cleanAddr(envelope.from)}>`, [250], "MAIL FROM");
    for (const to of envelope.to) await cmd(r, `RCPT TO:<${cleanAddr(to)}>`, [250, 251], "RCPT TO");
    await cmd(r, "DATA", [354], "DATA");
    await r.write(`${dotStuff(raw)}\r\n.\r\n`);
    const done = await readReply(r);
    if (done.code !== 250)
      throw new SmtpError(
        done.code,
        `Message rejected (${done.code}): ${done.lines.join(" ").slice(0, 300)}`,
        done.code >= 500,
      );
    return { response: `${done.code} ${done.lines.join(" ")}`.slice(0, 300) };
  });
}
