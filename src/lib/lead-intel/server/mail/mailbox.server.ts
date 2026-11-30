/**
 * Mailbox integration over standard IMAP/SMTP (e.g. studio@buildcraft.tech hosted on Amelu).
 * The password is stored encrypted in li_mail_secrets and only decrypted server-side.
 */
import type { Database } from "@/lib/supabase/database.types";
import { decryptSecret } from "../crypto.server";
import type { ServiceClient } from "../db.server";
import { withImap, type ImapConfig } from "./imap.server";
import { smtpSend, smtpVerify, type SmtpConfig } from "./smtp.server";
import { decodeWords, parseHeaders } from "./mime";

export type MailAccountRow = Database["public"]["Tables"]["li_mail_accounts"]["Row"];

export interface InboxHeader {
  uid: number;
  internalDate: string;
  flags: string[];
  headers: Map<string, string>;
}

/** Everything the app needs from a mailbox. Tests substitute a fake implementation. */
export interface MailTransport {
  test(): Promise<{ message: string; sentFolder: string; draftsFolder: string }>;
  send(raw: string, envelope: { from: string; to: string[] }): Promise<{ response: string }>;
  appendDraft(raw: string): Promise<{ uid: string }>;
  deleteDraft(uid: string): Promise<void>;
  appendSent(raw: string): Promise<void>;
  fetchInbox(
    knownUidValidity: number | null,
    lastUid: number,
    sinceDays: number,
    limit: number,
  ): Promise<{ uidvalidity: number; messages: InboxHeader[] }>;
  fetchRaw(uid: number): Promise<string>;
}

const HEADER_FIELDS = [
  "FROM",
  "TO",
  "SUBJECT",
  "DATE",
  "MESSAGE-ID",
  "IN-REPLY-TO",
  "REFERENCES",
  "AUTO-SUBMITTED",
  "PRECEDENCE",
  "CONTENT-TYPE",
  "X-AUTOREPLY",
];

const imapDate = (d: Date) =>
  `${d.getUTCDate()}-${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getUTCMonth()]}-${d.getUTCFullYear()}`;

export function imapTransport(acct: MailAccountRow, password: string): MailTransport {
  const imap: ImapConfig = {
    host: acct.imap_host,
    port: acct.imap_port,
    security: acct.imap_security as "tls" | "starttls",
    username: acct.username,
    password,
  };
  const smtp: SmtpConfig = {
    host: acct.smtp_host,
    port: acct.smtp_port,
    security: acct.smtp_security as "tls" | "starttls",
    username: acct.username,
    password,
    heloName: acct.email.split("@")[1] ?? "buildcraft.tech",
  };
  let folders: { sent: string; drafts: string } | null =
    acct.sent_folder && acct.drafts_folder
      ? { sent: acct.sent_folder, drafts: acct.drafts_folder }
      : null;
  const discover = async () => {
    if (folders) return folders;
    folders = await withImap(imap, async (c) => {
      const list = await c.list();
      const find = (flag: string, names: RegExp) =>
        list.find((f) => f.flags.some((x) => x.toLowerCase() === flag))?.name ??
        list.find((f) => names.test(f.name))?.name ??
        "";
      return {
        sent:
          find("\\sent", /^(inbox[./])?(sent|sent items|sent messages|enviados|gesendet)$/i) ||
          "Sent",
        drafts: find("\\drafts", /^(inbox[./])?(drafts|entwürfe|borradores)$/i) || "Drafts",
      };
    });
    return folders;
  };
  return {
    async test() {
      await withImap(imap, async (c) => void (await c.select("INBOX", true)));
      const f = await discover();
      await smtpVerify(smtp);
      return {
        message: `Connected: IMAP ${acct.imap_host} and SMTP ${acct.smtp_host} logins succeeded. Sent folder “${f.sent}”, drafts folder “${f.drafts}”.`,
        sentFolder: f.sent,
        draftsFolder: f.drafts,
      };
    },
    send: (raw, envelope) => smtpSend(smtp, envelope, raw),
    async appendDraft(raw) {
      const f = await discover();
      return withImap(imap, (c) => c.append(f.drafts, ["\\Draft", "\\Seen"], raw));
    },
    async deleteDraft(uid) {
      if (!uid) return;
      const f = await discover();
      await withImap(imap, (c) => c.deleteUid(f.drafts, uid));
    },
    async appendSent(raw) {
      const f = await discover();
      await withImap(imap, (c) => c.append(f.sent, ["\\Seen"], raw));
    },
    async fetchInbox(knownUidValidity, lastUid, sinceDays, limit) {
      return withImap(imap, async (c) => {
        const box = await c.select("INBOX", true);
        const fresh = knownUidValidity !== box.uidvalidity || lastUid <= 0;
        const uids = fresh
          ? await c.uidSearch(`SINCE ${imapDate(new Date(Date.now() - sinceDays * 86_400_000))}`)
          : (await c.uidSearch(`UID ${lastUid + 1}:*`)).filter((u) => u > lastUid);
        const take = uids.sort((a, b) => a - b).slice(-limit);
        const rows = await c.uidFetchHeaders(take, HEADER_FIELDS);
        return {
          uidvalidity: box.uidvalidity,
          messages: rows.map((r) => ({
            uid: r.uid,
            internalDate: r.internalDate,
            flags: r.flags,
            headers: parseHeaders(r.header),
          })),
        };
      });
    },
    fetchRaw: (uid) =>
      withImap(imap, async (c) => {
        await c.select("INBOX", true);
        return c.uidFetchRaw(uid);
      }),
  };
}

let override: ((acct: MailAccountRow, password: string) => MailTransport) | null = null;
export function setMailTransportFactory(f: typeof override) {
  override = f;
}

function env(name: string) {
  return (typeof process !== "undefined" ? process.env[name] : undefined)?.trim() || "";
}

/**
 * Mailbox hosts/identity from LEAD_INTEL_MAIL_* env vars.
 * Password may come from LEAD_INTEL_MAIL_PASSWORD or from encrypted li_mail_secrets
 * (shared via the live Supabase project so local and hosted servers both work).
 */
export function envMailConfig() {
  const email = env("LEAD_INTEL_MAIL_ADDRESS").toLowerCase();
  const imapHost = env("LEAD_INTEL_MAIL_IMAP_HOST");
  const smtpHost = env("LEAD_INTEL_MAIL_SMTP_HOST");
  if (!email || !imapHost || !smtpHost) return null;
  const sec = (v: string, port: number) =>
    v === "starttls" || v === "tls" ? v : port === 465 || port === 993 ? "tls" : "starttls";
  const imapPort = Number(env("LEAD_INTEL_MAIL_IMAP_PORT") || 993);
  const smtpPort = Number(env("LEAD_INTEL_MAIL_SMTP_PORT") || 465);
  return {
    email,
    display_name: env("LEAD_INTEL_MAIL_FROM_NAME"),
    username: env("LEAD_INTEL_MAIL_USERNAME") || email,
    imap_host: imapHost.toLowerCase(),
    imap_port: imapPort,
    imap_security: sec(env("LEAD_INTEL_MAIL_IMAP_SECURITY").toLowerCase(), imapPort),
    smtp_host: smtpHost.toLowerCase(),
    smtp_port: smtpPort,
    smtp_security: sec(env("LEAD_INTEL_MAIL_SMTP_SECURITY").toLowerCase(), smtpPort),
    hasPassword: Boolean(env("LEAD_INTEL_MAIL_PASSWORD")),
  };
}

/** Creates or refreshes the database row for the env-configured mailbox (password is separate). */
export async function ensureEnvMailAccount(db: ServiceClient) {
  const cfg = envMailConfig();
  if (!cfg) return null;
  const { hasPassword: _hp, ...fields } = cfg;
  const { data: existing } = await db
    .from("li_mail_accounts")
    .select("*")
    .eq("email", cfg.email)
    .maybeSingle();
  if (existing) {
    const changed = (
      [
        "username",
        "imap_host",
        "imap_port",
        "imap_security",
        "smtp_host",
        "smtp_port",
        "smtp_security",
      ] as const
    ).some((k) => String(existing[k]) !== String(fields[k]));
    if (!changed && (existing.display_name || !fields.display_name)) return existing;
    const { data } = await db
      .from("li_mail_accounts")
      .update({
        ...fields,
        display_name: fields.display_name || existing.display_name,
        ...(changed ? { status: "untested", sent_folder: "", drafts_folder: "" } : {}),
      })
      .eq("id", existing.id)
      .select("*")
      .single();
    return data;
  }
  const { count } = await db
    .from("li_mail_accounts")
    .select("id", { count: "exact", head: true })
    .eq("is_default", true);
  const { data } = await db
    .from("li_mail_accounts")
    .insert({ ...fields, is_default: !count })
    .select("*")
    .single();
  return data;
}

/** Like envMailConfig, but hasPassword is true if the env var OR a DB secret exists. */
export async function envMailboxStatus(db: ServiceClient) {
  const cfg = envMailConfig();
  if (!cfg) return null;
  if (cfg.hasPassword) return cfg;
  const acct = await ensureEnvMailAccount(db).catch(() => null);
  if (!acct) return cfg;
  const { data } = await db
    .from("li_mail_secrets")
    .select("account_id")
    .eq("account_id", acct.id)
    .maybeSingle();
  return { ...cfg, hasPassword: Boolean(data) };
}

export async function mailAccount(
  db: ServiceClient,
  preferred?: string | null,
  requireConnected = true,
) {
  await ensureEnvMailAccount(db).catch(() => null);
  let q = db.from("li_mail_accounts").select("*");
  q = preferred
    ? q.eq("id", preferred)
    : q.neq("status", "disabled").order("is_default", { ascending: false }).order("created_at");
  const { data } = await q.limit(1).maybeSingle();
  if (!data)
    throw new Error(
      "No mailbox is connected. Set the LEAD_INTEL_MAIL_* server variables or add one in Lead intelligence → Mailbox.",
    );
  if (requireConnected && data.status !== "connected")
    throw new Error(
      `The mailbox ${data.email} is not connected (${data.status}). Test the connection in Lead intelligence → Mailbox.`,
    );
  return data;
}

export async function transportFor(
  db: ServiceClient,
  acct: MailAccountRow,
): Promise<MailTransport> {
  // The env password wins for the env-configured address; otherwise use the encrypted stored one.
  const cfg = envMailConfig();
  let password = cfg && cfg.email === acct.email ? env("LEAD_INTEL_MAIL_PASSWORD") : "";
  if (!password) {
    const { data: sec } = await db
      .from("li_mail_secrets")
      .select("ciphertext,iv")
      .eq("account_id", acct.id)
      .maybeSingle();
    if (!sec)
      throw new Error(
        `No password is stored for ${acct.email}. Enter it in Lead intelligence → Mailbox (saved encrypted in this project).`,
      );
    password = await decryptSecret(sec.ciphertext, sec.iv);
  }
  return (override ?? imapTransport)(acct, password);
}

export const headerText = (h: Map<string, string>, k: string) => decodeWords(h.get(k) ?? "");
