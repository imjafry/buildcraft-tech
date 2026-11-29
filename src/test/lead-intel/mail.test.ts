import { afterEach, describe, expect, it } from "vitest";
import {
  setConnFactory,
  assertSafeMailHost,
  type RawConn,
} from "@/lib/lead-intel/server/mail/socket.server";
import {
  dotStuff,
  smtpSend,
  smtpVerify,
  SmtpError,
} from "@/lib/lead-intel/server/mail/smtp.server";
import {
  ImapClient,
  decodeFolder,
  encodeFolder,
  imapQuote,
} from "@/lib/lead-intel/server/mail/imap.server";
import {
  bounceInfo,
  buildMessage,
  decodeWords,
  isAutoReply,
  isBounce,
  messageIds,
  parseAddress,
  parseHeaders,
  parseMessage,
} from "@/lib/lead-intel/server/mail/mime";

const enc = new TextEncoder();
const dec = new TextDecoder();

/**
 * Scripted fake server: `respond` receives each complete line (or literal) the client sends and
 * returns what the server writes back. Records everything for assertions.
 */
function fakeServer(
  greeting: string,
  respond: (line: string, s: { tls: boolean; pendingLiteral: number }) => string | null,
) {
  const sent: string[] = [];
  const state = { tls: false, pendingLiteral: 0 };
  const out: string[] = [greeting];
  let inbuf = "";
  const waiters: ((v: Uint8Array | null) => void)[] = [];
  const flush = () => {
    while (out.length && waiters.length) waiters.shift()!(enc.encode(out.shift()!));
  };
  const conn = (): RawConn => ({
    write: async (data) => {
      inbuf += dec.decode(data);
      for (;;) {
        if (state.pendingLiteral > 0) {
          if (inbuf.length < state.pendingLiteral) break;
          const lit = inbuf.slice(0, state.pendingLiteral);
          inbuf = inbuf.slice(state.pendingLiteral);
          state.pendingLiteral = 0;
          sent.push(`[literal ${lit.length}]`);
          const r = respond(`\u0000LIT${lit}`, state);
          if (r) out.push(r);
          continue;
        }
        const i = inbuf.indexOf("\r\n");
        if (i < 0) break;
        const line = inbuf.slice(0, i);
        inbuf = inbuf.slice(i + 2);
        sent.push(line);
        const m = /\{(\d+)\}$/.exec(line);
        const r = respond(line, state);
        if (m) state.pendingLiteral = Number(m[1]);
        if (r) out.push(r);
      }
      flush();
    },
    read: () =>
      new Promise((resolve) => {
        waiters.push(resolve);
        flush();
      }),
    startTls: async () => {
      state.tls = true;
      return conn();
    },
    close: async () => {},
  });
  return { conn, sent, state };
}

afterEach(() => setConnFactory(null));

describe("SMTP client", () => {
  const cfg = {
    host: "smtp.amelu.test",
    port: 465,
    security: "tls" as const,
    username: "studio@buildcraft.tech",
    password: "pä55w0rd",
  };
  function smtpServer(opts: { rejectRcpt?: boolean; authFail?: boolean; tempFail?: boolean } = {}) {
    let inData = false;
    let body = "";
    return fakeServer("220 mail.amelu.test ESMTP\r\n", (line, s) => {
      if (inData) {
        if (line === ".") {
          inData = false;
          return opts.tempFail
            ? "451 4.3.0 Try again later\r\n"
            : "250 2.0.0 Ok: queued as ABC123\r\n";
        }
        body += `${line}\n`;
        return null;
      }
      if (line.startsWith("EHLO"))
        return `250-mail.amelu.test\r\n${s.tls ? "" : "250-STARTTLS\r\n"}250 AUTH PLAIN LOGIN\r\n`;
      if (line === "STARTTLS") return "220 Ready to start TLS\r\n";
      if (line.startsWith("AUTH PLAIN")) {
        const decoded = atob(line.slice(11));
        return !opts.authFail &&
          decoded ===
            `\u0000studio@buildcraft.tech\u0000${String.fromCharCode(...enc.encode("pä55w0rd"))}`
          ? "235 2.7.0 Authentication successful\r\n"
          : "535 5.7.8 Authentication failed\r\n";
      }
      if (line.startsWith("MAIL FROM")) return "250 Ok\r\n";
      if (line.startsWith("RCPT TO"))
        return opts.rejectRcpt
          ? "550 5.1.1 <nobody@x.pt>: Recipient address rejected\r\n"
          : "250 Ok\r\n";
      if (line === "DATA") {
        inData = true;
        return "354 End data with <CR><LF>.<CR><LF>\r\n";
      }
      if (line === "QUIT") return "221 Bye\r\n";
      return "500 Unknown\r\n";
    });
  }

  it("authenticates (UTF-8 password) and sends with dot-stuffing; only 250 counts as accepted", async () => {
    const srv = smtpServer();
    setConnFactory(async () => srv.conn());
    const r = await smtpSend(
      cfg,
      { from: "studio@buildcraft.tech", to: ["info@cafe.pt"] },
      "Subject: hi\r\n\r\n.leading dot\r\nbye",
    );
    expect(r.response).toContain("250");
    expect(srv.sent).toContain("MAIL FROM:<studio@buildcraft.tech>");
    expect(srv.sent).toContain("RCPT TO:<info@cafe.pt>");
    expect(srv.sent).toContain("..leading dot");
    expect(srv.sent.some((l) => l.includes("pä55w0rd"))).toBe(false); // password never sent in clear text lines
  });

  it("upgrades with STARTTLS on port 587", async () => {
    const srv = smtpServer();
    setConnFactory(async () => srv.conn());
    await smtpVerify({ ...cfg, port: 587, security: "starttls" });
    expect(srv.sent).toContain("STARTTLS");
    expect(srv.state.tls).toBe(true);
    expect(srv.sent.filter((l) => l.startsWith("EHLO"))).toHaveLength(2);
  });

  it("classifies failures: auth, permanent recipient rejection, temporary errors", async () => {
    setConnFactory(async () => smtpServer({ authFail: true }).conn());
    await expect(smtpVerify(cfg)).rejects.toMatchObject({ kind: "auth" });
    setConnFactory(async () => smtpServer({ rejectRcpt: true }).conn());
    const e = await smtpSend(
      cfg,
      { from: "studio@buildcraft.tech", to: ["nobody@x.pt"] },
      "x",
    ).catch((x: SmtpError) => x);
    expect(e).toBeInstanceOf(SmtpError);
    expect((e as SmtpError).recipientRejected).toBe(true);
    expect((e as SmtpError).kind).toBe("bad_request");
    setConnFactory(async () => smtpServer({ tempFail: true }).conn());
    await expect(
      smtpSend(cfg, { from: "studio@buildcraft.tech", to: ["a@b.pt"] }, "x"),
    ).rejects.toMatchObject({ kind: "unavailable" });
  });

  it("rejects header-injection in envelope addresses", async () => {
    setConnFactory(async () => smtpServer().conn());
    await expect(
      smtpSend(cfg, { from: "studio@buildcraft.tech", to: ["a@b.pt>\r\nRCPT TO:<x@y.z"] }, "x"),
    ).rejects.toBeInstanceOf(SmtpError);
  });

  it("dot-stuffs and normalises line endings", () => {
    expect(dotStuff("a\n.b\r\n..c")).toBe("a\r\n..b\r\n...c");
  });
});

describe("IMAP client", () => {
  const header =
    "From: Maria <maria@cafe.pt>\r\nSubject: Re: Your website\r\nMessage-ID: <r1@cafe.pt>\r\nIn-Reply-To: <orig-1@buildcraft.tech>\r\n\r\n";
  function imapServer() {
    let appended = "";
    let appendTag = "";
    const srv = fakeServer("* OK [CAPABILITY IMAP4rev1] Stalwart ready\r\n", (line) => {
      if (line.startsWith("\u0000LIT")) {
        appended = line.slice(4);
        return null;
      }
      const [tag, cmd] = line.split(" ");
      switch (cmd?.toUpperCase()) {
        case "LOGIN":
          return line.includes('"right-pass"')
            ? `${tag} OK Logged in\r\n`
            : `${tag} NO [AUTHENTICATIONFAILED] Invalid credentials\r\n`;
        case "CAPABILITY":
          return `* CAPABILITY IMAP4rev1 UIDPLUS SPECIAL-USE\r\n${tag} OK\r\n`;
        case "LIST":
          return `* LIST (\\HasNoChildren) "/" "INBOX"\r\n* LIST (\\HasNoChildren \\Sent) "/" "Sent Items"\r\n* LIST (\\HasNoChildren \\Drafts) "/" "Drafts"\r\n${tag} OK\r\n`;
        case "SELECT":
        case "EXAMINE":
          return `* 3 EXISTS\r\n* OK [UIDVALIDITY 77] ok\r\n* OK [UIDNEXT 13] ok\r\n${tag} OK [READ-WRITE]\r\n`;
        case "UID":
          if (/UID SEARCH/i.test(line)) return `* SEARCH 10 11 12\r\n${tag} OK\r\n`;
          if (/UID FETCH/i.test(line))
            return `* 3 FETCH (UID 12 FLAGS (\\Seen) INTERNALDATE "29-Nov-2026 10:00:00 +0000" BODY[HEADER.FIELDS (FROM SUBJECT)] {${header.length}}\r\n${header})\r\n${tag} OK\r\n`;
          if (/UID STORE|UID EXPUNGE/i.test(line)) return `${tag} OK\r\n`;
          return `${tag} BAD\r\n`;
        case "APPEND":
          appendTag = tag!;
          return "+ Ready for literal data\r\n";
        case "LOGOUT":
          return `* BYE\r\n${tag} OK\r\n`;
      }
      if (line === "") return `${appendTag} OK [APPENDUID 77 42] Append completed\r\n`;
      return `${tag} BAD\r\n`;
    });
    return { ...srv, appended: () => appended };
  }

  it("logs in, lists special-use folders, fetches headers with literals and appends drafts", async () => {
    const srv = imapServer();
    setConnFactory(async () => srv.conn());
    const c = await ImapClient.connect({
      host: "imap.amelu.test",
      port: 993,
      security: "tls",
      username: "studio@buildcraft.tech",
      password: "right-pass",
    });
    expect(c.capabilities.has("UIDPLUS")).toBe(true);
    const folders = await c.list();
    expect(folders.find((f) => f.flags.includes("\\Sent"))?.name).toBe("Sent Items");
    const box = await c.select("INBOX", true);
    expect(box.uidvalidity).toBe(77);
    const uids = await c.uidSearch("UID 10:*");
    expect(uids).toEqual([10, 11, 12]);
    const rows = await c.uidFetchHeaders([12], ["FROM", "SUBJECT"]);
    expect(rows[0]!.uid).toBe(12);
    expect(parseHeaders(rows[0]!.header).get("in-reply-to")).toBe("<orig-1@buildcraft.tech>");
    const r = await c.append("Drafts", ["\\Draft"], "Subject: draft\r\n\r\nhello");
    expect(r.uid).toBe("42");
    expect(srv.appended()).toContain("hello");
  });

  it("reports wrong credentials as an authentication error", async () => {
    setConnFactory(async () => imapServer().conn());
    await expect(
      ImapClient.connect({
        host: "imap.amelu.test",
        port: 993,
        security: "tls",
        username: "studio@buildcraft.tech",
        password: "wrong",
      }),
    ).rejects.toMatchObject({ kind: "auth" });
  });

  it("quotes safely and encodes international folder names", () => {
    expect(imapQuote('a"b\\c')).toBe('"a\\"b\\\\c"');
    expect(imapQuote("pässword")).toBeNull(); // sent as a literal instead
    expect(() => imapQuote("a\r\nB LOGOUT")).toThrow();
    expect(decodeFolder(encodeFolder("Entwürfe"))).toBe("Entwürfe");
    expect(encodeFolder("Entwürfe")).toBe("Entw&APw-rfe");
  });
});

describe("mail host validation", () => {
  it("blocks private hosts and non-mail ports", async () => {
    await expect(assertSafeMailHost("127.0.0.1", 993)).rejects.toThrow();
    await expect(assertSafeMailHost("mail.amelu.test", 22)).rejects.toThrow(/not allowed/);
    await expect(assertSafeMailHost("intranet", 993)).rejects.toThrow();
    await expect(
      assertSafeMailHost("mail.example.com", 465, async () => ["10.0.0.4"]),
    ).rejects.toThrow(/private/);
    await expect(
      assertSafeMailHost("mail.example.com", 465, async () => ["93.184.216.34"]),
    ).resolves.toBeUndefined();
  });
});

describe("MIME", () => {
  it("builds messages with Message-ID, threading, encoded subject and no header injection", () => {
    const raw = buildMessage({
      from: "studio@buildcraft.tech",
      fromName: "Jafry | BuildCraft",
      to: "info@café.pt\r\nBcc: victim@example.com",
      subject: "Olá — café\r\nBcc: x@y.z",
      body: "Line 1\nLine 2 ✓",
      messageId: "<abc@buildcraft.tech>",
      inReplyTo: "<orig@buildcraft.tech>",
      listUnsubscribe: {
        url: "https://buildcraft.tech/unsubscribe?t=1",
        mailto: "studio@buildcraft.tech",
      },
    });
    const [head] = raw.split("\r\n\r\n");
    expect(head!.split("\r\n").filter((l) => /^bcc:/i.test(l))).toHaveLength(0);
    expect(head).toMatch(/^Subject: =\?UTF-8\?B\?/m);
    expect(head).toContain("Message-ID: <abc@buildcraft.tech>");
    expect(head).toContain("In-Reply-To: <orig@buildcraft.tech>");
    expect(head).toContain("List-Unsubscribe-Post: List-Unsubscribe=One-Click");
    expect(head).toMatch(/^Date: /m);
    const p = parseMessage(raw);
    expect(p.text).toBe("Line 1\r\nLine 2 ✓");
    expect(decodeWords(p.headers.get("subject")!)).toBe("Olá — café Bcc: x@y.z");
  });

  it("parses multipart replies with quoted-printable and encoded words", () => {
    const raw = [
      "From: =?UTF-8?Q?Jo=C3=A3o?= <JOAO@Tasca.pt>",
      "Subject: =?ISO-8859-1?Q?Re:_Caf=E9?=",
      'Content-Type: multipart/alternative; boundary="b1"',
      "",
      "--b1",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: quoted-printable",
      "",
      "Ol=C3=A1, sim, interessa-nos!=",
      "",
      "--b1",
      "Content-Type: text/html; charset=utf-8",
      "",
      "<p>Olá</p>",
      "--b1--",
    ].join("\r\n");
    const p = parseMessage(raw);
    expect(p.text.trim()).toBe("Olá, sim, interessa-nos!");
    expect(parseAddress(p.headers.get("from")!)).toEqual({
      name: "João",
      address: "joao@tasca.pt",
    });
    expect(decodeWords(p.headers.get("subject")!)).toBe("Re: Café");
  });

  it("extracts failed recipients and the original Message-ID from bounce reports", () => {
    const raw = [
      "From: Mail Delivery System <MAILER-DAEMON@amelu.test>",
      "Subject: Undelivered Mail Returned to Sender",
      'Content-Type: multipart/report; report-type=delivery-status; boundary="r"',
      "",
      "--r",
      "Content-Type: text/plain",
      "",
      "This is the mail system. Your message could not be delivered.",
      "--r",
      "Content-Type: message/delivery-status",
      "",
      "Final-Recipient: rfc822; info@gone.pt",
      "Action: failed",
      "Status: 5.1.1",
      "--r",
      "Content-Type: text/rfc822-headers",
      "",
      "Message-ID: <orig-7@buildcraft.tech>",
      "To: info@gone.pt",
      "--r--",
    ].join("\r\n");
    const p = parseMessage(raw);
    expect(isBounce(p.headers)).toBe(true);
    expect(bounceInfo(p)).toEqual({
      recipients: ["info@gone.pt"],
      messageIds: ["<orig-7@buildcraft.tech>"],
    });
  });

  it("recognises auto-replies and collects reference ids", () => {
    expect(isAutoReply(parseHeaders("Auto-Submitted: auto-replied\r\nSubject: hi"))).toBe(true);
    expect(isAutoReply(parseHeaders("Subject: Out of office until Monday"))).toBe(true);
    expect(isAutoReply(parseHeaders("Subject: Re: Your website"))).toBe(false);
    expect(messageIds("<a@x> <B@Y>")).toEqual(["<a@x>", "<b@y>"]);
  });
});

describe("mailbox from server environment", () => {
  it("reads the Yatega/Amelu settings and keeps the password out of the config object", async () => {
    const { envMailConfig } = await import("@/lib/lead-intel/server/mail/mailbox.server");
    const keys = ["ADDRESS", "IMAP_HOST", "SMTP_HOST", "SMTP_PORT", "PASSWORD", "FROM_NAME"].map(
      (k) => `LEAD_INTEL_MAIL_${k}`,
    );
    const saved = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    Object.assign(process.env, {
      LEAD_INTEL_MAIL_ADDRESS: "Studio@BuildCraft.tech",
      LEAD_INTEL_MAIL_IMAP_HOST: "marduk.mx.amelu.org",
      LEAD_INTEL_MAIL_SMTP_HOST: "marduk.mx.amelu.org",
      LEAD_INTEL_MAIL_SMTP_PORT: "587",
      LEAD_INTEL_MAIL_PASSWORD: "secret-value",
      LEAD_INTEL_MAIL_FROM_NAME: "Jafry | BuildCraft",
    });
    try {
      const c = envMailConfig()!;
      expect(c).toMatchObject({
        email: "studio@buildcraft.tech",
        username: "studio@buildcraft.tech",
        imap_port: 993,
        imap_security: "tls",
        smtp_port: 587,
        smtp_security: "starttls",
        hasPassword: true,
      });
      expect(JSON.stringify(c)).not.toContain("secret-value");
      delete process.env["LEAD_INTEL_MAIL_IMAP_HOST"];
      expect(envMailConfig()).toBeNull();
    } finally {
      for (const k of keys) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    }
  });
});
