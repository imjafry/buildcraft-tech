/**
 * End-to-end test of the lead intelligence pipeline against a real Postgres database through
 * the local Supabase stand-in (scripts/local-stack). All third-party APIs (OpenStreetMap,
 * DNS-over-HTTPS, websites, PageSpeed, Anthropic) are mocked, and the mailbox (IMAP/SMTP)
 * is a fake transport.
 *
 * Runs only when LI_STACK_URL and LI_STACK_SERVICE_KEY are set, e.g.:
 *   scripts/local-stack/reset-db.sh && node scripts/local-stack/server.mjs &
 *   LI_STACK_URL=http://127.0.0.1:54321 LI_STACK_SERVICE_KEY=<service key> bunx vitest run src/test/lead-intel/integration.test.ts
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

const URL_ = process.env["LI_STACK_URL"];
const KEY = process.env["LI_STACK_SERVICE_KEY"];
const run = Boolean(URL_ && KEY);

const realFetch = globalThis.fetch;

// ------------------------------------------------------------------ fake internet
const OLD_SITE = `<html><head><title>Tasca Antiga</title></head><body><center><font>Bem-vindo</font></center>
<p>Reservas por telefone. <a href="mailto:info@tascaantiga.pt">info@tascaantiga.pt</a> <a href="tel:+351213000111">213 000 111</a></p>
<a href="/contactos">Contactos</a><p>© 2014 Tasca Antiga</p></body></html>`;
const CONTACT_PAGE = `<html><body><h1>Contactos</h1><p>Proprietário: João Ferreira</p><p>Email: info@tascaantiga.pt</p></body></html>`;
const WIX_SITE = `<!doctype html><html lang="pt"><head><meta name="viewport" content="width=device-width"><title>Flores da Ana | Florista em Lisboa</title><meta name="description" content="Flores frescas"></head>
<body><h1>Flores da Ana</h1><p>Encomendas: <a href="mailto:ana@floresdaana.pt">ana@floresdaana.pt</a></p><p>© ${new Date().getFullYear()}</p><script src="https://static.wixstatic.com/x.js"></script></body></html>`;

const state = {
  smtpFail: false,
  sent: [] as { raw: string; to: string[] }[],
  drafts: new Map<string, string>(),
  sentFolder: [] as string[],
  inbox: [] as { uid: number; headers: Record<string, string> }[],
  anthropicCalls: 0,
};

/** In-memory mailbox standing in for Amelu's IMAP/SMTP servers. */
const fakeMailbox = () => ({
  async test() {
    return { message: "ok", sentFolder: "Sent", draftsFolder: "Drafts" };
  },
  async send(raw: string, env: { from: string; to: string[] }) {
    if (state.smtpFail) {
      const { ProviderError } = await import("@/lib/lead-intel/server/providers/http.server");
      throw new ProviderError("unavailable", "451 4.3.0 Try again later");
    }
    state.sent.push({ raw, to: env.to });
    return { response: "250 2.0.0 Ok: queued" };
  },
  async appendDraft(raw: string) {
    const uid = String(state.drafts.size + 100);
    state.drafts.set(uid, raw);
    return { uid };
  },
  async deleteDraft(uid: string) {
    state.drafts.delete(uid);
  },
  async appendSent(raw: string) {
    state.sentFolder.push(raw);
  },
  async fetchInbox(_v: number | null, lastUid: number) {
    return {
      uidvalidity: 7,
      messages: state.inbox
        .filter((m) => m.uid > lastUid)
        .map((m) => ({
          uid: m.uid,
          internalDate: "29-Nov-2026 10:00:00 +0000",
          flags: [],
          headers: new Map(Object.entries(m.headers)),
        })),
    };
  },
  async fetchRaw() {
    return "";
  },
});

const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), { status, headers: { "content-type": "application/json" } });

async function fakeFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = new URL(
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
  );
  const method = (init?.method ?? "GET").toUpperCase();
  if (URL_ && url.origin === new URL(URL_).origin) return realFetch(input, init);
  switch (url.hostname) {
    case "overpass-api.de":
      return json({
        elements: [
          {
            type: "node",
            id: 101,
            lat: 38.71,
            lon: -9.14,
            tags: {
              name: "Tasca Antiga",
              amenity: "restaurant",
              website: "http://tascaantiga.pt",
              phone: "+351 213 000 111",
              "addr:street": "Rua da Rosa",
              "addr:housenumber": "12",
              "addr:city": "Lisboa",
            },
          },
          {
            type: "node",
            id: 102,
            lat: 38.72,
            lon: -9.15,
            tags: {
              name: "Flores da Ana",
              amenity: "restaurant",
              website: "https://floresdaana.wixsite.com/home",
            },
          },
          {
            type: "node",
            id: 103,
            lat: 38.73,
            lon: -9.16,
            tags: {
              name: "Starbucks",
              amenity: "restaurant",
              brand: "Starbucks",
              "brand:wikidata": "Q37158",
            },
          },
          {
            type: "node",
            id: 104,
            lat: 38.74,
            lon: -9.17,
            tags: {
              name: "Café Sem Site",
              amenity: "restaurant",
              "contact:email": "cafesemsite@gmail.com",
              "contact:whatsapp": "+351 912 345 678",
              phone: "+351 912 345 678",
            },
          },
        ],
      });
    case "cloudflare-dns.com": {
      const name = url.searchParams.get("name") ?? "";
      const type = url.searchParams.get("type");
      if (type === "MX") return json({ Answer: [{ type: 15, data: `10 mx.${name}.` }] });
      if (type === "A") return json({ Answer: [{ type: 1, data: "93.184.216.34" }] });
      return json({ Answer: [] });
    }
    case "tascaantiga.pt":
      if (url.protocol === "https:") throw new TypeError("fetch failed: ECONNREFUSED");
      if (method === "HEAD") return new Response(null, { status: 200 });
      if (url.pathname === "/contactos")
        return new Response(CONTACT_PAGE, { headers: { "content-type": "text/html" } });
      return new Response(OLD_SITE, { headers: { "content-type": "text/html" } });
    case "floresdaana.wixsite.com":
      return method === "HEAD"
        ? new Response(null)
        : new Response(WIX_SITE, { headers: { "content-type": "text/html" } });
    case "www.googleapis.com":
      return json({
        lighthouseResult: {
          fetchTime: new Date().toISOString(),
          categories: {
            performance: { score: 0.31 },
            accessibility: { score: 0.62 },
            seo: { score: 0.7 },
            "best-practices": { score: 0.5 },
          },
          audits: { "largest-contentful-paint": { numericValue: 6100, displayValue: "6.1 s" } },
        },
      });
    case "api.anthropic.com": {
      state.anthropicCalls++;
      const body = JSON.parse(String(init?.body ?? "{}")) as {
        system?: string;
        messages?: { content: string }[];
      };
      const user = body.messages?.[0]?.content ?? "";
      const name = /"business_name": "([^"]+)"/.exec(user)?.[1] ?? "there";
      let out: object;
      if ((body.system ?? "").includes("follow-up"))
        out = {
          greeting: `Hi ${name} team,`,
          body: "Just following up on my note about your website.",
          question: "Would a quick mock-up be useful?",
        };
      else if ((body.system ?? "").includes("WhatsApp"))
        out = {
          opening: `Olá ${name}! I found you while researching independent restaurants in Lisbon and noticed no website is listed for you.`,
          question: "Do most guests find you through Google Maps today?",
        };
      else if ((body.system ?? "").includes("senior web consultant"))
        out = {
          business_impact: "Customers on phones struggle to use the site.",
          recommendations: ["Responsive layout", "HTTPS"],
          redesign_direction: "A simple, fast, mobile-first site with a menu and booking.",
          opportunity_summary: "Clear, measurable website problems.",
          outreach_angle: "The site has no HTTPS.",
          suitability: 0.8,
          suitability_reason: "Independent restaurant.",
        };
      else
        out = {
          subject: `${name}'s website`,
          greeting: `Hi ${name} team,`,
          opening: `I came across ${name} while researching independent restaurants in Lisbon, and noticed the website doesn't use HTTPS yet.`,
          value:
            "Guests checking the menu on their phone see a 'Not secure' warning, which can put people off before they book.",
          question: `How do most guests book a table at ${name} today?`,
        };
      return json({
        content: [{ type: "text", text: JSON.stringify(out) }],
        usage: { input_tokens: 500, output_tokens: 150 },
        model: "claude-test",
      });
    }
  }
  throw new Error(`Unexpected outbound request in test: ${method} ${url}`);
}

// ------------------------------------------------------------------ helpers
type DB = ReturnType<typeof createClient<Database>>;
let db: DB;

async function drain(maxRounds = 30) {
  const { runWorker } = await import("@/lib/lead-intel/server/worker.server");
  for (let i = 0; i < maxRounds; i++) {
    const r = await runWorker({ db, budgetMs: 20_000, maxJobs: 50 });
    if (r.remaining === 0 && r.processed === 0) return;
    // Retries are scheduled in the future; pull them forward so the test does not wait.
    await db
      .from("li_jobs")
      .update({ run_after: new Date(Date.now() - 1000).toISOString() })
      .eq("status", "queued");
  }
}

describe.skipIf(!run)("lead intelligence end-to-end (local stack)", () => {
  beforeAll(async () => {
    process.env["LEAD_INTEL_ENCRYPTION_KEY"] = "integration-test-master-key-0123456789";
    process.env["SITE_URL"] = "https://buildcraft.tech";
    db = createClient<Database>(URL_!, KEY!, {
      auth: { persistSession: false },
      global: { fetch: realFetch },
    });
    const { setServiceDb } = await import("@/lib/lead-intel/server/db.server");
    setServiceDb(db);
    const { setMailTransportFactory } = await import("@/lib/lead-intel/server/mail/mailbox.server");
    setMailTransportFactory(fakeMailbox);
    vi.stubGlobal("fetch", fakeFetch);
    const nil = "00000000-0000-0000-0000-000000000000";
    for (const t of [
      "li_jobs",
      "li_messages",
      "li_campaigns",
      "li_whatsapp_proposals",
      "li_businesses",
      "li_searches",
      "li_mail_accounts",
      "li_suppression",
      "li_api_keys",
      "li_exclusions",
    ] as const)
      await db.from(t).delete().neq("id", nil);
    await db
      .from("li_country_rules")
      .update({ email_basis: "needs_review" })
      .eq("country_code", "PT");
    await db
      .from("li_settings")
      .update({
        value: {
          automatic_sending_enabled: false,
          daily_limit: 20,
          hourly_limit: 6,
          min_interval_seconds: 30,
          max_attempts: 2,
        },
      })
      .eq("key", "sending");
  }, 60_000);
  afterAll(() => vi.unstubAllGlobals());

  it("discovers, verifies, audits and scores real (mocked) businesses without inventing data", async () => {
    const { enqueue } = await import("@/lib/lead-intel/server/pipeline.server");
    const { data: s } = await db
      .from("li_searches")
      .insert({
        name: "Lisbon test",
        countries: ["PT"],
        cities: ["PT:Lisbon"],
        industries: ["restaurant"],
        target_count: 10,
        filters: { independent_only: true, public_email_required: true },
      })
      .select("id")
      .single()
      .then((r) => (r.error ? Promise.reject(new Error(r.error.message)) : r));
    await enqueue(db, [
      { type: "search.plan", search_id: s!.id, idempotency_key: `plan:${s!.id}` },
    ]);
    await drain();
    const { data: search } = await db.from("li_searches").select("*").eq("id", s!.id).single();
    expect(search!.status).toBe("completed");
    expect(search!.found_count).toBe(4);
    expect(search!.new_count).toBe(3);
    expect(search!.rejected_count).toBe(1); // Starbucks (chain)

    const { data: biz } = await db.from("li_businesses").select("*").order("name");
    expect(biz!.map((b) => b.name)).toEqual(["Café Sem Site", "Flores da Ana", "Tasca Antiga"]);
    const tasca = biz!.find((b) => b.name === "Tasca Antiga")!;
    const flores = biz!.find((b) => b.name === "Flores da Ana")!;
    const cafe = biz!.find((b) => b.name === "Café Sem Site")!;

    expect(tasca.website_status).toBe("http_only");
    expect(tasca.email_status).toBe("verified");
    expect(tasca.primary_email).toBe("info@tascaantiga.pt");
    expect(tasca.contact_person).toBe("João Ferreira");
    expect(tasca.whatsapp_status).toBe("phone_only"); // a phone number is never assumed to be WhatsApp
    expect(flores.website_status).toBe("free_subdomain");
    expect(cafe.website_status).toBe("none");
    expect(cafe.whatsapp_status).toBe("verified");

    // Every primary email appears in a mocked public source.
    const published = new Set([
      "info@tascaantiga.pt",
      "ana@floresdaana.pt",
      "cafesemsite@gmail.com",
    ]);
    for (const b of biz!) if (b.primary_email) expect(published.has(b.primary_email)).toBe(true);

    // Evidence: every verified email has a source URL.
    const { data: ev } = await db
      .from("li_evidence")
      .select("*")
      .eq("claim", "email")
      .eq("verification_status", "verified");
    expect(ev!.length).toBeGreaterThanOrEqual(3);
    for (const e of ev!) expect(e.source_url).toMatch(/^https?:\/\//);

    // Audits: Lighthouse stored only where measured; no score invented for "no website".
    const { data: audits } = await db.from("li_website_audits").select("*");
    const ta = audits!.find((a) => a.business_id === tasca.id)!;
    expect((ta.lighthouse as { scores: Record<string, number> }).scores["performance"]).toBe(31);
    const ca = audits!.find((a) => a.business_id === cafe.id)!;
    expect(ca.status).toBe("no_website");
    expect(ca.overall_score).toBeNull();
    expect(ca.lighthouse).toBeNull();
    expect(ta.ai_provider).toBe("rules"); // no AI key configured yet → rule-based text, clearly labelled

    // Scores with explanations.
    const { data: scores } = await db.from("li_lead_scores").select("*");
    expect(scores!.length).toBe(3);
    expect(tasca.score).toBeGreaterThanOrEqual(60);
    expect(tasca.lead_status).toBe("qualified");
  }, 120_000);

  it("skips duplicates on a repeated search", async () => {
    const { enqueue } = await import("@/lib/lead-intel/server/pipeline.server");
    const { data: s } = await db
      .from("li_searches")
      .insert({
        countries: ["PT"],
        cities: ["PT:Lisbon"],
        industries: ["restaurant"],
        target_count: 10,
        filters: {},
      })
      .select("id")
      .single();
    await enqueue(db, [
      { type: "search.plan", search_id: s!.id, idempotency_key: `plan:${s!.id}` },
    ]);
    await drain();
    const { data: search } = await db.from("li_searches").select("*").eq("id", s!.id).single();
    expect(search!.new_count).toBe(0);
    expect(search!.duplicate_count).toBe(3);
    const { count } = await db.from("li_businesses").select("id", { count: "exact", head: true });
    expect(count).toBe(3);
  }, 60_000);

  it("generates personalised drafts and mailbox drafts, sends only when fully approved, within limits", async () => {
    const { encryptSecret } = await import("@/lib/lead-intel/server/crypto.server");
    const { createCampaign, campaignAction } =
      await import("@/lib/lead-intel/server/admin-ops.server");
    const { campaignTick, sendMessage } = await import("@/lib/lead-intel/server/outreach.server");
    // AI key
    const { data: k } = await db
      .from("li_api_keys")
      .insert({
        provider_id: "anthropic",
        label: "test",
        is_default: true,
        settings: { model: "claude-test" },
      })
      .select("id")
      .single();
    const enc = await encryptSecret("sk-ant-test-key-123456");
    await db
      .from("li_api_key_secrets")
      .insert({ key_id: k!.id, ciphertext: enc.ciphertext, iv: enc.iv });
    // Mailbox (studio@buildcraft.tech on an IMAP/SMTP host); password stored encrypted.
    const { data: acct } = await db
      .from("li_mail_accounts")
      .insert({
        email: "studio@buildcraft.tech",
        username: "studio@buildcraft.tech",
        imap_host: "imap.amelu.test",
        smtp_host: "smtp.amelu.test",
        is_default: true,
      })
      .select("id")
      .single();
    const pw = await encryptSecret("mailbox-password");
    await db
      .from("li_mail_secrets")
      .insert({ account_id: acct!.id, ciphertext: pw.ciphertext, iv: pw.iv });
    const { testMailAccount } = await import("@/lib/lead-intel/server/admin-ops.server");
    expect((await testMailAccount(db, acct!.id)).ok).toBe(true);

    const { data: tasca } = await db
      .from("li_businesses")
      .select("id")
      .eq("name", "Tasca Antiga")
      .single();
    const created = await createCampaign(
      db,
      {
        name: "Test",
        business_ids: [tasca!.id],
        daily_limit: 5,
        hourly_limit: 1,
        min_interval_seconds: 30,
        followups_enabled: true,
        followup_days: [3, 5, 7],
        create_mail_drafts: true,
        notes: "",
      },
      null,
    );
    expect(created.added).toBe(1);
    await drain();
    const { data: msgs } = await db.from("li_messages").select("*").eq("campaign_id", created.id);
    expect(msgs).toHaveLength(1);
    const msg = msgs![0]!;
    expect(msg.status).toBe("draft");
    expect((msg.validation as { ok: boolean }).ok).toBe(true);
    expect(msg.body).toContain("I'm Jafry, founder of BuildCraft.");
    expect(msg.body).toContain("Tasca Antiga");
    expect(msg.draft_uid).toBe("100");
    expect(state.drafts.get("100")).toContain("Tasca Antiga");

    // Draft-only: nothing is sent.
    expect((await campaignTick({ db }, created.id)).sent).toBe(0);
    // Manual send is blocked until the country has a lawful basis set.
    const blocked = await sendMessage({ db }, msg.id, { manual: true });
    expect(blocked.status).toBe("blocked");
    expect(blocked.reasons.join(" ")).toMatch(/lawful basis/);
    expect(state.sent).toHaveLength(0);

    await db
      .from("li_country_rules")
      .update({ email_basis: "legitimate_interest" })
      .eq("country_code", "PT");
    await campaignAction(db, { id: created.id, action: "approve_sending" }, null);
    await campaignAction(db, { id: created.id, action: "activate" }, null);
    expect((await campaignTick({ db }, created.id)).note).toMatch(/Automatic sending is off/);
    await db
      .from("li_settings")
      .update({
        value: {
          automatic_sending_enabled: true,
          daily_limit: 20,
          hourly_limit: 6,
          min_interval_seconds: 30,
          max_attempts: 2,
        },
      })
      .eq("key", "sending");
    expect((await campaignTick({ db }, created.id)).sent).toBe(0); // not approved yet
    await campaignAction(db, { id: created.id, action: "approve_all" }, null);
    const tick = await campaignTick({ db }, created.id);
    expect(tick.sent, tick.note).toBe(1);
    const { data: sent } = await db.from("li_messages").select("*").eq("id", msg.id).single();
    expect(sent!.status).toBe("sent");
    expect(sent!.message_id_header).toMatch(/^<[0-9a-f-]+@buildcraft\.tech>$/);
    expect(sent!.thread_root).toBe(sent!.message_id_header);
    expect(sent!.smtp_response).toContain("250");
    expect(state.sent[0]!.to).toEqual(["info@tascaantiga.pt"]);
    expect(state.sent[0]!.raw).toContain(`Message-ID: ${sent!.message_id_header}`);
    expect(state.sent[0]!.raw).toContain("From: Jafry | BuildCraft <studio@buildcraft.tech>");
    expect(state.drafts.size).toBe(0); // draft removed from the mailbox after sending
    expect(state.sentFolder).toHaveLength(1); // copy kept in Sent
    // Hourly limit of 1 is respected.
    const again = await campaignTick({ db }, created.id);
    expect(again.sent).toBe(0);
    // Duplicate prevention: the same message cannot be sent twice.
    expect((await sendMessage({ db }, msg.id, { manual: true })).status).toBe("blocked");
    expect(state.sent).toHaveLength(1);
    const { data: fu } = await db.from("li_followups").select("*");
    expect(fu).toHaveLength(3);
  }, 120_000);

  it("never records a failed SMTP send as sent", async () => {
    const { sendMessage } = await import("@/lib/lead-intel/server/outreach.server");
    const { data: flores } = await db
      .from("li_businesses")
      .select("id,primary_email")
      .eq("name", "Flores da Ana")
      .single();
    const { data: m } = await db
      .from("li_messages")
      .insert({
        idempotency_key: "manual-test",
        business_id: flores!.id,
        to_email: flores!.primary_email,
        subject: "Hello",
        body: "Hi?\n\nno thanks — I won't contact you again",
        status: "draft",
        validation: { ok: true },
      })
      .select("id")
      .single();
    state.smtpFail = true;
    const r = await sendMessage({ db }, m!.id, { manual: true });
    state.smtpFail = false;
    expect(["retry", "failed"], r.reasons.join(" ")).toContain(r.status);
    const { data: after } = await db
      .from("li_messages")
      .select("status,smtp_response,sent_at")
      .eq("id", m!.id)
      .single();
    expect(after!.status).not.toBe("sent");
    expect(after!.smtp_response).toBe("");
    expect(after!.sent_at).toBeNull();
  }, 60_000);

  it("stops follow-ups when the prospect replies", async () => {
    const { followupsTick } = await import("@/lib/lead-intel/server/outreach.server");
    await db
      .from("li_followups")
      .update({ due_at: new Date(Date.now() - 60_000).toISOString() })
      .eq("step", 1);
    const { data: orig } = await db
      .from("li_messages")
      .select("message_id_header")
      .eq("kind", "initial")
      .eq("status", "sent")
      .single();
    state.inbox.push(
      { uid: 1, headers: { from: "Newsletter <news@other.example>", subject: "Weekly news" } },
      {
        uid: 2,
        headers: {
          from: "João <info@tascaantiga.pt>",
          subject: "Out of office",
          "auto-submitted": "auto-replied",
          "in-reply-to": orig!.message_id_header,
        },
      },
      {
        uid: 3,
        headers: {
          from: "=?UTF-8?Q?Jo=C3=A3o?= <INFO@tascaantiga.pt>",
          subject: "Re: Tasca Antiga's website",
          "in-reply-to": orig!.message_id_header,
          "message-id": "<r1@tascaantiga.pt>",
        },
      },
    );
    const r = await followupsTick({ db });
    expect(r.drafted).toBe(0);
    const { data: fu } = await db.from("li_followups").select("status,cancelled_reason");
    expect(fu!.every((f) => f.status === "cancelled")).toBe(true);
    const { data: b } = await db
      .from("li_businesses")
      .select("outreach_status")
      .eq("name", "Tasca Antiga")
      .single();
    expect(b!.outreach_status).toBe("replied");
    const { data: inbox } = await db
      .from("li_inbox_messages")
      .select("uid,kind,business_id,from_name")
      .order("uid");
    expect(inbox!.map((m) => m.kind)).toEqual(["other", "auto_reply", "reply"]);
    expect(inbox![0]!.business_id).toBeNull();
    expect(inbox![2]!.from_name).toBe("João");
    const { data: acct } = await db.from("li_mail_accounts").select("inbox_last_uid").single();
    expect(acct!.inbox_last_uid).toBe(3);
  }, 60_000);

  it("suppresses addresses whose delivery failed", async () => {
    const { syncAllInboxes, sendMessage } = await import("@/lib/lead-intel/server/outreach.server");
    const { data: cafe } = await db
      .from("li_businesses")
      .select("id,primary_email")
      .eq("name", "Café Sem Site")
      .single();
    const { data: m } = await db
      .from("li_messages")
      .insert({
        idempotency_key: "bounce-test",
        business_id: cafe!.id,
        to_email: cafe!.primary_email,
        subject: "Hello",
        body: "Hi?\n\nno thanks — I won't contact you again",
        status: "draft",
        validation: { ok: true },
      })
      .select("id")
      .single();
    expect((await sendMessage({ db }, m!.id, { manual: true })).status).toBe("sent");
    const { data: sent } = await db
      .from("li_messages")
      .select("message_id_header")
      .eq("id", m!.id)
      .single();
    state.inbox.push({
      uid: 4,
      headers: {
        from: "Mail Delivery System <MAILER-DAEMON@amelu.test>",
        subject: "Undelivered Mail Returned to Sender",
        "in-reply-to": sent!.message_id_header,
      },
    });
    const r = await syncAllInboxes({ db });
    expect(r[0]!.bounces).toBe(1);
    const { data: sup } = await db
      .from("li_suppression")
      .select("reason")
      .eq("email", cafe!.primary_email)
      .single();
    expect(sup!.reason).toBe("bounced");
  }, 60_000);

  it("honours unsubscribe links immediately", async () => {
    const { signToken } = await import("@/lib/lead-intel/server/crypto.server");
    const { unsubscribeToken } = await import("@/lib/lead-intel/unsubscribe.functions");
    const t = await signToken("unsubscribe", { e: "ana@floresdaana.pt" });
    expect((await unsubscribeToken(t)).ok).toBe(true);
    expect((await unsubscribeToken(`${t}x`)).ok).toBe(false);
    const { data: sup } = await db
      .from("li_suppression")
      .select("reason")
      .eq("email", "ana@floresdaana.pt")
      .single();
    expect(sup!.reason).toBe("unsubscribed");
    const { data: m } = await db
      .from("li_messages")
      .select("status")
      .eq("to_email", "ana@floresdaana.pt");
    expect(m!.every((x) => ["cancelled", "failed", "sent"].includes(x.status))).toBe(true);
  });

  it("creates WhatsApp proposals only for numbers a source identifies as WhatsApp", async () => {
    const { generateWhatsAppProposal } = await import("@/lib/lead-intel/server/outreach.server");
    const { data: cafe } = await db
      .from("li_businesses")
      .select("id")
      .eq("name", "Café Sem Site")
      .single();
    const p = await generateWhatsAppProposal({ db }, cafe!.id);
    expect(p.number).toBe("+351912345678");
    expect(p.message).toContain("24-Hour Redesign Challenge");
    expect(p.evidence_id).toBeTruthy();
    const { data: tasca } = await db
      .from("li_businesses")
      .select("id")
      .eq("name", "Tasca Antiga")
      .single();
    await expect(generateWhatsAppProposal({ db }, tasca!.id)).rejects.toThrow(
      /no verified WhatsApp/,
    );
  });

  it("exports qualified leads and only verified WhatsApp leads", async () => {
    const { buildExport } = await import("@/lib/lead-intel/server/admin-ops.server");
    const a = await buildExport(db, { kind: "qualified", format: "csv" });
    expect(a.rows).toBeGreaterThanOrEqual(1);
    const csv = new TextDecoder().decode(Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0)));
    expect(csv).toContain("Tasca Antiga");
    const b = await buildExport(db, { kind: "whatsapp", format: "xlsx" });
    expect(b.rows).toBe(1);
  });
});
