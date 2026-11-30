# AI Lead Intelligence

Admin module at **/admin/lead-intel** for finding, verifying, qualifying and contacting independent
businesses (Europe by default). Everything is configured from the admin; no code changes are
needed to change providers, keys, countries, industries, campaigns or sending limits.

## Setup

1. **Apply the migration** `supabase/migrations/20261129100000_lead_intelligence.sql`
   (`supabase db push`, or paste it into the Supabase SQL editor). It only adds new `li_*`
   tables/functions; no existing table is changed.
2. **Server environment** (hosting provider + local `.env`, never committed):
   - `SUPABASE_SERVICE_ROLE_KEY` — background jobs and secret storage run server-side.
   - `LEAD_INTEL_ENCRYPTION_KEY` — AES-256-GCM key material for stored API keys and the mailbox password.
   - `CRON_SECRET` — protects the worker endpoint.
3. **Schedule the worker** (otherwise jobs only run while an admin page that processes jobs is open):
   ```sql
   -- Supabase: enable pg_cron and pg_net, then
   select cron.schedule('lead-intel-worker', '* * * * *', $$
     select net.http_post(
       url := 'https://buildcraft.tech/api/lead-intel/worker',
       headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>'),
       timeout_milliseconds := 30000);
   $$);
   ```
   Any external cron (Cloudflare Cron Trigger, GitHub Actions, cron-job.org) calling
   `POST /api/lead-intel/worker` with the bearer secret works the same way.
4. **AI providers**: Admin → Lead intelligence → AI providers. Add keys (several per provider),
   choose the preferred key, rotation mode and the provider order per task.
5. **Mailbox**: Admin → Lead intelligence → Mailbox. Enter the IMAP and SMTP settings your mail host
   gives for mail clients (for studio@buildcraft.tech on Amelu: the IMAP/SMTP hostnames from Amelu,
   usually IMAP 993 SSL/TLS and SMTP 465 SSL/TLS or 587 STARTTLS) and the mailbox password. The
   connection test logs in to both and finds the Sent and Drafts folders.
   Alternatively configure hosts with server variables — `LEAD_INTEL_MAIL_ADDRESS`, `LEAD_INTEL_MAIL_FROM_NAME`,
   `LEAD_INTEL_MAIL_USERNAME`, `LEAD_INTEL_MAIL_IMAP_HOST/PORT/SECURITY`, `LEAD_INTEL_MAIL_SMTP_HOST/PORT/SECURITY`
   — and save the mailbox password in the Mailbox UI (encrypted in `li_mail_secrets` on this Supabase
   project, so local and production both use it). Optional `LEAD_INTEL_MAIL_PASSWORD` overrides the
   stored secret. For studio@buildcraft.tech on Yatega (formerly Amelu): `marduk.mx.amelu.org`, IMAP 993
   TLS, SMTP 465 TLS (or 587 STARTTLS). The free Yatega plan allows 150 sends per domain per day —
   keep the daily limit well below that.
6. **Compliance**: Settings → *Email eligibility by country*. Sending is blocked for a country until
   you set a lawful basis. Defaults are conservative and are not legal advice.

## How it works

```
search.plan → search.fetch (country × city × industry) → lead.inspect → lead.audit → lead.score
campaign → outreach.generate (AI parts + mandatory text) → mailbox draft (IMAP Drafts) → approve → campaign.tick → SMTP send + copy in Sent
followups.tick (reads inbox first; drafts stop on reply/unsubscribe/bounce/not interested) · replies.sync (IMAP inbox: replies by In-Reply-To/References or sender, bounces by delivery reports)
```

- **Jobs** live in `li_jobs` and are claimed with leases (`li_claim_jobs`, `FOR UPDATE SKIP LOCKED`),
  with idempotency keys, retries with exponential backoff and per-job logs (`li_job_logs`).
- **Providers** go through `runWithFallback`: preferred/round-robin key order, cool-down on 429,
  retries on 5xx/timeouts, fallback to the next provider, usage and health recorded per key.
- **Website inspection** fetches the real site with SSRF protection (private IP/DNS checks on every
  redirect hop, size and time limits). Lighthouse/Core Web Vitals come only from PageSpeed Insights.
- **Evidence**: every claim (existence, email, phone, WhatsApp, website issue, contact person) is
  stored in `li_evidence` with source URL, type, date, summary, status and confidence.
- **Emails** are verified by syntax + MX + a recorded public source. Unverified emails are never
  qualified or contacted. WhatsApp is "verified" only from an explicit wa.me link / "WhatsApp" label
  on the business's site or an explicit WhatsApp tag on its listing.
- **Personalisation**: the AI writes the opening observation, why it matters and the closing
  question from measured facts; the founder introduction, links, 24-hour offer, price range,
  sign-off and opt-out are inserted verbatim and validated before approval.
- **Sending** happens only when: automatic sending is on, the campaign is approved for sending and
  active, the message is approved and passes content checks, the recipient is verified and not
  suppressed, the country has a lawful basis, and daily/hourly/interval limits allow it. A message is
  marked sent only when the SMTP server answers 250 to the message data. Each message carries its own
  Message-ID; follow-ups use In-Reply-To/References so they thread in the recipient's mail client.
- **Mailbox connection**: own small SMTP and IMAP clients over TLS (Cloudflare `cloudflare:sockets` in
  production, Node `tls` locally). Hosts are validated (no private networks; mail ports only).
- **Prompt-injection hygiene**: scraped text is sanitised and fenced as untrusted data; model output
  is schema-validated; the model never decides links, prices or recipients.

## Status

| Area | Status |
| --- | --- |
| Lead discovery (OpenStreetMap Overpass) | Fully implemented (no key needed) |
| Lead discovery (Google Places API, Bright Data SERP/Maps) | Implemented — awaiting your API keys; Bright Data parsing follows its documented parsed-JSON fields and should be checked against a real response |
| Website inspection, audit, evidence, scoring, qualification | Fully implemented |
| Lighthouse / Core Web Vitals (PageSpeed Insights) | Implemented; works keyless at low volume, a key raises quota |
| AI analysis & personalisation (Anthropic, OpenAI-compatible, Gemini) | Implemented — awaiting your API keys (without a key, audits use rule-based text and email generation is unavailable) |
| Muse AI | Not supported: muse.ai is a video platform with no lead-research or text-generation API. Use the OpenAI-compatible adapter for custom endpoints |
| Mailbox (IMAP/SMTP: drafts, sending, Sent copy, inbox reading, reply/bounce detection) | Implemented — awaiting your Amelu IMAP/SMTP settings and password |
| Follow-ups, suppression, unsubscribe page + one-click header | Fully implemented |
| WhatsApp proposals, click-to-chat, manual tracking | Fully implemented. Automated WhatsApp sending is not implemented (would require the WhatsApp Business Platform) |
| Exports (XLSX/CSV, qualified + verified-WhatsApp formats) | Fully implemented |
| Analytics | Fully implemented; costs are estimates from prices you enter per key |
| Background processing | Implemented; needs `CRON_SECRET` + a scheduler for unattended runs |
| Email verification via third-party API (e.g. ZeroBounce) | Not implemented (DNS/MX + source verification only; no SMTP probing) |

## Tests

- `bun run test` — unit tests (SSRF, encryption, inspection, audit, scoring, providers, rotation,
  fallback, SMTP/IMAP protocol clients, MIME building/parsing, bounces, compose validation, exports,
  access control).
- End-to-end against a real database (local stack, all external APIs mocked):
  ```sh
  scripts/local-stack/reset-db.sh && node scripts/local-stack/server.mjs &
  LI_STACK_URL=http://127.0.0.1:54321 LI_STACK_SERVICE_KEY=<SERVICE_KEY printed by the server> \
    bunx vitest run src/test/lead-intel/integration.test.ts
  ```
