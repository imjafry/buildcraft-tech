/**
 * RFC 5322/2045 helpers: building outgoing plain-text messages and parsing incoming ones
 * (headers, encoded words, multipart, quoted-printable/base64, delivery-status reports).
 */

const enc = new TextEncoder();

const b64utf8 = (s: string) => {
  const bytes = enc.encode(s);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

/** RFC 2047 encoded-word for non-ASCII; strips CR/LF to prevent header injection. */
export function encodeHeader(value: string) {
  const clean = value.replace(/[\r\n]+/g, " ").trim();
  return /^[\x20-\x7e]*$/.test(clean) ? clean : `=?UTF-8?B?${b64utf8(clean)}?=`;
}

const cleanAddr = (v: string) => v.replace(/[\r\n<>,;"]/g, "").trim();

export function newMessageId(fromAddress: string) {
  const domain = cleanAddr(fromAddress).split("@")[1] || "buildcraft.tech";
  return `<${crypto.randomUUID()}@${domain}>`;
}

export interface OutgoingMessage {
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  body: string;
  messageId: string;
  date?: Date;
  inReplyTo?: string;
  references?: string;
  listUnsubscribe?: { url: string; mailto: string };
}

/** Builds an RFC 5322 message (CRLF line endings, base64 UTF-8 text body). */
export function buildMessage(m: OutgoingMessage) {
  const body = b64utf8(m.body.replace(/\r?\n/g, "\r\n")).replace(/(.{76})/g, "$1\r\n");
  const headers = [
    `From: ${m.fromName ? `${encodeHeader(m.fromName)} <${cleanAddr(m.from)}>` : cleanAddr(m.from)}`,
    `To: ${cleanAddr(m.to)}`,
    `Subject: ${encodeHeader(m.subject)}`,
    `Date: ${(m.date ?? new Date()).toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: ${m.messageId.replace(/[\r\n\s]/g, "")}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
  ];
  if (m.inReplyTo) {
    headers.push(`In-Reply-To: ${m.inReplyTo.replace(/[\r\n]/g, "")}`);
    headers.push(`References: ${(m.references || m.inReplyTo).replace(/[\r\n]/g, " ")}`);
  }
  if (m.listUnsubscribe) {
    headers.push(
      `List-Unsubscribe: <${m.listUnsubscribe.url.replace(/[\r\n<>]/g, "")}>, <mailto:${cleanAddr(m.listUnsubscribe.mailto)}?subject=unsubscribe>`,
    );
    headers.push("List-Unsubscribe-Post: List-Unsubscribe=One-Click");
  }
  return `${headers.join("\r\n")}\r\n\r\n${body}\r\n`;
}

// ------------------------------------------------------------------ parsing
function decodeBytes(bytes: Uint8Array, charset: string) {
  try {
    return new TextDecoder(charset || "utf-8", { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

const latin1Bytes = (s: string) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);

function qpDecode(s: string) {
  const out: number[] = [];
  const t = s.replace(/=\r?\n/g, "");
  for (let i = 0; i < t.length; i++) {
    if (t[i] === "=" && /^[0-9A-F]{2}$/i.test(t.slice(i + 1, i + 3))) {
      out.push(parseInt(t.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      const code = t.charCodeAt(i);
      if (code < 128) out.push(code);
      else out.push(...enc.encode(t[i]!));
    }
  }
  return new Uint8Array(out);
}

function b64Decode(s: string) {
  try {
    return latin1Bytes(atob(s.replace(/[^A-Za-z0-9+/=]/g, "")));
  } catch {
    return new Uint8Array();
  }
}

/** Decodes RFC 2047 encoded words (=?charset?B|Q?...?=). */
export function decodeWords(value: string) {
  return value.replace(
    /=\?([^?]+)\?([BQbq])\?([^?]*)\?=(\s+(?==\?))?/g,
    (_, cs: string, e: string, text: string) =>
      decodeBytes(
        e.toUpperCase() === "B" ? b64Decode(text) : qpDecode(text.replace(/_/g, " ")),
        cs.toLowerCase(),
      ),
  );
}

export function parseHeaders(block: string): Map<string, string> {
  const map = new Map<string, string>();
  const unfolded = block.replace(/\r?\n[ \t]+/g, " ");
  for (const line of unfolded.split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i <= 0) continue;
    const k = line.slice(0, i).trim().toLowerCase();
    const v = line.slice(i + 1).trim();
    map.set(k, map.has(k) ? `${map.get(k)} ${v}` : v);
  }
  return map;
}

export function parseAddress(value: string): { name: string; address: string } {
  const v = decodeWords(value || "");
  const m = /^(.*?)<([^>]+)>/.exec(v);
  if (m) return { name: m[1]!.trim().replace(/^"|"$/g, ""), address: m[2]!.trim().toLowerCase() };
  const a = /[^\s<>"]+@[^\s<>"]+/.exec(v)?.[0] ?? "";
  return { name: "", address: a.toLowerCase() };
}

export const messageIds = (value: string) =>
  (value.match(/<[^<>\s]+>/g) ?? []).map((x) => x.toLowerCase());

function param(header: string, name: string) {
  return new RegExp(`${name}\\s*=\\s*"?([^";]+)"?`, "i").exec(header)?.[1]?.trim() ?? "";
}

export interface ParsedMessage {
  headers: Map<string, string>;
  text: string;
  html: string;
  /** Raw text of message/delivery-status parts (bounces). */
  deliveryStatus: string;
  /** Headers of an attached original message (message/rfc822 or text/rfc822-headers). */
  originalHeaders: string;
}

export function parseMessage(raw: string): ParsedMessage {
  const out: ParsedMessage = {
    headers: new Map(),
    text: "",
    html: "",
    deliveryStatus: "",
    originalHeaders: "",
  };
  const walk = (part: string, depth: number, top: boolean) => {
    const split = part.search(/\r?\n\r?\n/);
    const head = split >= 0 ? part.slice(0, split) : part;
    const body = split >= 0 ? part.slice(split).replace(/^\r?\n\r?\n/, "") : "";
    const h = parseHeaders(head);
    if (top) out.headers = h;
    const ct = (h.get("content-type") ?? "text/plain").toLowerCase();
    const cte = (h.get("content-transfer-encoding") ?? "").toLowerCase();
    if (ct.startsWith("multipart/") && depth < 6) {
      const boundary = param(h.get("content-type") ?? "", "boundary");
      if (!boundary) return;
      const pieces = body.split(
        new RegExp(
          `\\r?\\n?--${boundary.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:--)?[ \\t]*\\r?\\n?`,
        ),
      );
      for (const p of pieces) if (p.trim()) walk(p, depth + 1, false);
      return;
    }
    if (ct.startsWith("message/delivery-status")) {
      out.deliveryStatus += body;
      return;
    }
    if (ct.startsWith("message/rfc822") || ct.startsWith("text/rfc822-headers")) {
      const s = body.search(/\r?\n\r?\n/);
      out.originalHeaders += s >= 0 ? body.slice(0, s) : body;
      return;
    }
    const bytes =
      cte === "base64"
        ? b64Decode(body)
        : cte === "quoted-printable"
          ? qpDecode(body)
          : latin1Bytes(body);
    const charset = param(h.get("content-type") ?? "", "charset").toLowerCase();
    const text = decodeBytes(
      bytes,
      cte === "base64" || cte === "quoted-printable" || charset ? charset || "utf-8" : "utf-8",
    );
    if (ct.startsWith("text/html")) out.html ||= text;
    else if (ct.startsWith("text/plain") || !ct.includes("/")) out.text ||= text;
  };
  walk(raw, 0, true);
  return out;
}

export function htmlToText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export interface BounceInfo {
  recipients: string[];
  messageIds: string[];
}

/** Extracts failed recipients and the original Message-ID from a delivery failure report. */
export function bounceInfo(p: ParsedMessage): BounceInfo {
  const recipients = new Set<string>();
  for (const m of p.deliveryStatus.matchAll(
    /(?:Final|Original)-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+)>?/gi,
  ))
    recipients.add(m[1]!.toLowerCase());
  if (!recipients.size)
    for (const m of p.text.matchAll(/(?:^|\s)<?([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})>?[:\s]/gim))
      recipients.add(m[1]!.toLowerCase());
  const ids = new Set<string>(messageIds(parseHeaders(p.originalHeaders).get("message-id") ?? ""));
  for (const m of p.text.matchAll(/Message-ID:\s*(<[^>\s]+>)/gi)) ids.add(m[1]!.toLowerCase());
  return { recipients: [...recipients], messageIds: [...ids] };
}

export function isBounce(h: Map<string, string>) {
  const from = (h.get("from") ?? "").toLowerCase();
  return (
    /mailer-daemon|postmaster|mail delivery (subsystem|system)/.test(from) ||
    /multipart\/report.*delivery-status/i.test(h.get("content-type") ?? "") ||
    /^(undeliver|delivery status notification|returned mail|failure notice|mail delivery failed)/i.test(
      decodeWords(h.get("subject") ?? ""),
    )
  );
}

export function isAutoReply(h: Map<string, string>) {
  return (
    /auto-(replied|generated)/i.test(h.get("auto-submitted") ?? "") ||
    /^(auto_reply|bulk|junk)$/i.test(h.get("precedence") ?? "") ||
    Boolean(h.get("x-autoreply") || h.get("x-autorespond")) ||
    /^(out of office|automatic reply|auto(matic)?[- ]?reply|abwesend|fuera de la oficina|absence|resposta automática)/i.test(
      decodeWords(h.get("subject") ?? ""),
    )
  );
}
