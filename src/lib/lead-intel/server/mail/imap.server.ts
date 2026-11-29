/**
 * Small IMAP4rev1 client (RFC 3501 + UIDPLUS/SPECIAL-USE when available): login, folder list,
 * select, UID search/fetch, append, delete. Enough for reading the inbox, saving drafts and
 * keeping a copy of sent mail. Literals ({n}) are handled in both directions.
 */
import { ProviderError } from "../providers/http.server";
import { LineReader, openConn, type Security } from "./socket.server";

export interface ImapConfig {
  host: string;
  port: number;
  security: Security;
  username: string;
  password: string;
  timeoutMs?: number;
}

export class ImapError extends ProviderError {
  constructor(message: string, kind: "auth" | "bad_request" | "unavailable" = "bad_request") {
    super(kind, message);
    this.name = "ImapError";
  }
}

export interface Untagged {
  text: string;
  literals: Uint8Array[];
}

const enc = new TextEncoder();
const dec = new TextDecoder();

/** Quotes an IMAP string; returns null when a literal is required. */
export function imapQuote(s: string): string | null {
  if (/[\r\n]/.test(s)) throw new ImapError("Line breaks are not allowed here.");
  if (/[^\x20-\x7e]/.test(s)) return null;
  return `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Encodes a folder name in modified UTF-7 (RFC 3501 §5.1.3). */
export function encodeFolder(name: string) {
  return name.replace(/&/g, "&-").replace(/[^\x20-\x7e]+/g, (chunk) => {
    const bytes: number[] = [];
    for (const c of chunk) {
      const code = c.codePointAt(0)!;
      if (code > 0xffff) {
        const v = code - 0x10000;
        bytes.push(
          ((0xd800 + (v >> 10)) >> 8) & 0xff,
          (0xd800 + (v >> 10)) & 0xff,
          ((0xdc00 + (v & 0x3ff)) >> 8) & 0xff,
          (0xdc00 + (v & 0x3ff)) & 0xff,
        );
      } else bytes.push(code >> 8, code & 0xff);
    }
    return `&${btoa(String.fromCharCode(...bytes))
      .replace(/=+$/, "")
      .replace(/\//g, ",")}-`;
  });
}

export function decodeFolder(name: string) {
  return name.replace(/&([^-]*)-/g, (_, b: string) => {
    if (!b) return "&";
    const bin = atob(b.replace(/,/g, "/") + "===".slice((b.length + 3) % 4));
    let out = "";
    for (let i = 0; i + 1 < bin.length; i += 2)
      out += String.fromCharCode((bin.charCodeAt(i) << 8) | bin.charCodeAt(i + 1));
    return out;
  });
}

export class ImapClient {
  private tag = 0;
  capabilities = new Set<string>();
  private constructor(private r: LineReader) {}

  static async connect(cfg: ImapConfig): Promise<ImapClient> {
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
    const c = new ImapClient(new LineReader(conn, timeout));
    try {
      const greet = await c.r.readLine();
      if (!/^\* (OK|PREAUTH)/i.test(greet))
        throw new ImapError(`Unexpected IMAP greeting: ${greet.slice(0, 120)}`, "unavailable");
      if (cfg.security === "starttls") {
        await c.run("STARTTLS");
        c.r.replace(await c.r.conn.startTls(cfg.host));
      }
      await c.login(cfg.username, cfg.password);
      await c.capability();
      return c;
    } catch (error) {
      await conn.close().catch(() => {});
      throw error;
    }
  }

  /** Reads one response line, pulling in any literals it announces. */
  private async readResponse(): Promise<Untagged> {
    let text = await this.r.readLine();
    const literals: Uint8Array[] = [];
    for (;;) {
      const m = /\{(\d+)\+?\}$/.exec(text);
      if (!m) break;
      const n = Number(m[1]);
      if (n > 5_000_000) throw new ImapError("Message too large to read.");
      literals.push(await this.r.readBytes(n));
      text = `${text.slice(0, m.index)}{L${literals.length - 1}}${await this.r.readLine()}`;
    }
    return { text, literals };
  }

  /** Sends a command (with optional literals) and collects untagged responses until the tagged reply. */
  async run(
    command: string,
    literals: Uint8Array[] = [],
  ): Promise<{ untagged: Untagged[]; text: string }> {
    const tag = `A${++this.tag}`;
    const parts = command.split("\u0000LITERAL\u0000");
    await this.r.write(`${tag} ${parts[0]}`);
    for (let i = 0; i < literals.length; i++) {
      await this.r.write(`{${literals[i]!.length}}\r\n`);
      // Wait for the continuation request.
      for (;;) {
        const line = await this.r.readLine();
        if (line.startsWith("+")) break;
        if (line.startsWith(`${tag} `))
          throw new ImapError(line.slice(tag.length + 1).slice(0, 200));
      }
      await this.r.write(literals[i]!);
      await this.r.write(parts[i + 1] ?? "");
    }
    await this.r.write("\r\n");
    const untagged: Untagged[] = [];
    for (;;) {
      const resp = await this.readResponse();
      if (resp.text.startsWith(`${tag} `)) {
        const rest = resp.text.slice(tag.length + 1);
        if (/^OK/i.test(rest)) return { untagged, text: rest };
        const authFail = /^NO/i.test(rest) && /LOGIN|AUTHENTICATE/i.test(command.slice(0, 14));
        throw new ImapError(
          `${command.split(" ")[0]} failed: ${rest.slice(0, 200)}`,
          authFail ? "auth" : "bad_request",
        );
      }
      if (resp.text.startsWith("+")) continue;
      untagged.push(resp);
    }
  }

  private arg(value: string, literals: Uint8Array[]) {
    const q = imapQuote(value);
    if (q !== null) return q;
    literals.push(enc.encode(value));
    return "\u0000LITERAL\u0000";
  }

  async login(user: string, pass: string) {
    const literals: Uint8Array[] = [];
    const cmd = `LOGIN ${this.arg(user, literals)} ${this.arg(pass, literals)}`;
    try {
      await this.run(cmd, literals);
    } catch (error) {
      if (error instanceof ImapError)
        throw new ImapError("IMAP login failed: check the username and password.", "auth");
      throw error;
    }
  }

  async capability() {
    const { untagged } = await this.run("CAPABILITY");
    for (const u of untagged) {
      const m = /^\* CAPABILITY (.*)$/i.exec(u.text);
      if (m) for (const c of m[1]!.split(" ")) this.capabilities.add(c.toUpperCase());
    }
    return this.capabilities;
  }

  async list(): Promise<{ name: string; flags: string[] }[]> {
    const { untagged } = await this.run('LIST "" "*"');
    const out: { name: string; flags: string[] }[] = [];
    for (const u of untagged) {
      const m = /^\* LIST \(([^)]*)\) (?:"[^"]*"|NIL) (.+)$/i.exec(u.text);
      if (!m) continue;
      let raw = m[2]!.trim();
      if (/^\{L(\d+)\}$/.test(raw)) raw = dec.decode(u.literals[Number(/\d+/.exec(raw)![0])]);
      else if (raw.startsWith('"')) raw = raw.slice(1, -1).replace(/\\(["\\])/g, "$1");
      out.push({ name: raw, flags: m[1]!.split(" ").filter(Boolean) });
    }
    return out;
  }

  async select(folder: string, readOnly = false) {
    const literals: Uint8Array[] = [];
    const { untagged } = await this.run(
      `${readOnly ? "EXAMINE" : "SELECT"} ${this.arg(encodeFolder(folder), literals)}`,
      literals,
    );
    let uidvalidity = 0;
    let uidnext = 0;
    let exists = 0;
    for (const u of untagged) {
      const v = /UIDVALIDITY (\d+)/i.exec(u.text);
      if (v) uidvalidity = Number(v[1]);
      const n = /UIDNEXT (\d+)/i.exec(u.text);
      if (n) uidnext = Number(n[1]);
      const e = /^\* (\d+) EXISTS/i.exec(u.text);
      if (e) exists = Number(e[1]);
    }
    return { uidvalidity, uidnext, exists };
  }

  async uidSearch(criteria: string): Promise<number[]> {
    const { untagged } = await this.run(`UID SEARCH ${criteria}`);
    const out: number[] = [];
    for (const u of untagged) {
      const m = /^\* SEARCH ?(.*)$/i.exec(u.text);
      if (m) out.push(...m[1]!.split(" ").filter(Boolean).map(Number));
    }
    return out;
  }

  async uidFetchHeaders(uids: number[], fields: string[]) {
    if (!uids.length) return [];
    const { untagged } = await this.run(
      `UID FETCH ${uids.join(",")} (UID FLAGS INTERNALDATE BODY.PEEK[HEADER.FIELDS (${fields.join(" ")})])`,
    );
    return untagged
      .filter((u) => /^\* \d+ FETCH/i.test(u.text))
      .map((u) => ({
        uid: Number(/UID (\d+)/i.exec(u.text)?.[1] ?? 0),
        flags: (/FLAGS \(([^)]*)\)/i.exec(u.text)?.[1] ?? "").split(" ").filter(Boolean),
        internalDate: /INTERNALDATE "([^"]+)"/i.exec(u.text)?.[1] ?? "",
        header: u.literals[0] ? dec.decode(u.literals[0]) : "",
      }))
      .filter((m) => m.uid > 0);
  }

  async uidFetchRaw(uid: number, maxBytes = 300_000): Promise<string> {
    const { untagged } = await this.run(`UID FETCH ${uid} (UID BODY.PEEK[]<0.${maxBytes}>)`);
    const f = untagged.find((u) => /^\* \d+ FETCH/i.test(u.text) && u.literals.length);
    if (!f) throw new ImapError("Message not found.");
    return new TextDecoder("utf-8", { fatal: false }).decode(f.literals[0]);
  }

  async append(folder: string, flags: string[], raw: string): Promise<{ uid: string }> {
    const literals: Uint8Array[] = [];
    const name = this.arg(encodeFolder(folder), literals);
    literals.push(enc.encode(raw.replace(/\r?\n/g, "\r\n")));
    const { text } = await this.run(
      `APPEND ${name} (${flags.join(" ")}) \u0000LITERAL\u0000`,
      literals,
    );
    return { uid: /APPENDUID \d+ (\d+)/i.exec(text)?.[1] ?? "" };
  }

  async deleteUid(folder: string, uid: string) {
    await this.select(folder);
    await this.run(`UID STORE ${Number(uid)} +FLAGS.SILENT (\\Deleted)`);
    if (this.capabilities.has("UIDPLUS")) await this.run(`UID EXPUNGE ${Number(uid)}`);
    else await this.run("EXPUNGE");
  }

  async logout() {
    try {
      await this.run("LOGOUT");
    } catch {
      /* server may close first */
    }
    await this.r.conn.close().catch(() => {});
  }
}

export async function withImap<T>(cfg: ImapConfig, fn: (c: ImapClient) => Promise<T>): Promise<T> {
  const c = await ImapClient.connect(cfg);
  try {
    return await fn(c);
  } finally {
    await c.logout();
  }
}
