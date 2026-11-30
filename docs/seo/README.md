# BuildCraft — international SEO audit & implementation (28 Nov 2026)

Scope: SEO only. **No visual, layout, typography, animation, form-behaviour or content changes
were made.** Checkpoint before any edit: git tag `checkpoint/pre-seo-2026-11-28` (= `d980966`,
clean tree). Files in this folder: `keywords.csv` (research + URL map), `content-roadmap.md`
(90 days), `monthly-report-template.md`.

Honesty notes: no search volumes, CPCs or difficulty scores are quoted — no Keyword Planner,
Search Console, Ahrefs or Semrush data was available to me. Competition is judged from live
result pages. Performance figures are lab measurements I ran (method below), not PageSpeed
Insights (its public API quota was exhausted) and not field data.

---

## 1. Audit — prioritised

Checked live (all 36 sitemap URLs fetched and parsed) and in source.

### Critical
1. **GA4 is not collecting anything.** The consent-gated loader exists (`src/lib/consent.ts`) but
   `VITE_GA_MEASUREMENT_ID` is empty locally and no Measurement ID is in the live bundle. No
   organic traffic or lead data exists for the site. → needs your GA4 property ID (see §6).
2. **No conversion tracking.** No event fired on a successful inquiry. → fixed in code (§2.4).
3. **Brand-name collision.** "BuildCraft" is a long-running Minecraft mod; brand searches are
   dominated by mod pages (CurseForge, Modrinth, GitHub, wikis). People searching the brand
   alone may never reach buildcraft.tech. → mitigations in §5.

### High
4. Home `<title>` had no service term ("Digital product engineering studio"). → fixed.
5. Descriptions over ~160 chars on Home (202), Challenge (174), Contact (169), About (162). → fixed.
6. About/Work/Services titles 63–66 chars (truncated). → fixed (≤ 60 incl. brand where possible).
7. All 28 case-study titles were just the project name ("PINCH Travel — BuildCraft") because the
   seed copied `seo_title = title`. → titles now add the category + "case study"; a genuinely
   custom SEO title set in Admin still wins.
8. Trailing-slash URLs (`/services/`) answered **307 temporary**. → now a single **301** (§2.2).
9. Search Console HTML-tag verification is not configured (`VITE_GOOGLE_SITE_VERIFICATION`
   empty). Fine if the property is DNS-verified — to be confirmed in Search Console.

### Medium
10. Home H1 "We engineer digital products that scale." carries no service description. Changing
    visible text is outside this brief → proposal in §7 for your approval.
11. Case studies are thin (≈220–275 words each, same template). Real depth (problem, approach,
    stack, outcome) would help them rank for "<industry> website" terms → §7.
12. Services `Service` and case-study `CreativeWork` pointed at an Organization `@id` that is not
    on those pages. → now carry an inline Organization node (name + url).
13. TTFB varies 0.1–2.2 s (and up to 9 s on a cold first desktop hit in my test): the worker
    renders every request and `Cache-Control: no-cache` on HTML. Edge HTML caching would help
    most; it is a hosting/config change → §6.
14. Google Fonts CSS is render-blocking (3 families). Self-hosting would cut ~1 RTT off FCP;
    it can change the font-swap moment, so left for approval.

### Already correct (verified, unchanged)
- 200 on every public URL; real 404s; `/work/project-1…4` → 301 `/work`; `http://` and `www.` → 301 apex.
- One canonical per page, absolute; `/admin` noindex + disallowed in robots.txt.
- Sitemap auto-generated from published projects, with `lastmod` and image entries; noindexed paths excluded; 46 internal links checked — **0 broken**.
- One H1 per page; H2/H3 structure logical; `lang="en"`; `og:locale en_US`.
- Every `<img>` has `alt` (the 2 empty ones are the decorative wordmark inside a labelled link — correct); width/height present on all; `fetchpriority=high` on the first cover; lazy below the fold.
- JSON-LD: ProfessionalService + WebSite, Person, Service, FAQPage, ItemList, CreativeWork, BreadcrumbList — all backed by visible content; no fabricated ratings/reviews/addresses.
- CLS ≈ 0–0.04.
- hreflang correctly absent (one English version).

## 2. Implemented (code)

All changes are in `<head>` output, JSON-LD, the server entry or analytics calls. No component
markup, CSS or copy on the page changed.

### 2.1 Titles & descriptions
| Page | Title (new) | Desc chars |
| --- | --- | --- |
| `/` | BuildCraft — Web app & SaaS development studio | 157 |
| `/services` | Web app, dashboard, e-commerce & API development — BuildCraft | 158 (kept) |
| `/work` | Case studies — web apps, websites & e-commerce — BuildCraft | 120 (kept) |
| `/about` | About Jafry Mondol Deep, senior full-stack engineer — BuildCraft | 155 |
| `/contact` | Start a web app, SaaS or e-commerce project — BuildCraft | 157 |
| `/24-hour-challenge` | (kept) | 157 |
| `/work/<slug>` | `<Project> — <Category> case study — BuildCraft` | short summaries (<110) get "Built by BuildCraft with <stack>." |

Admin → SEO (`seo_metadata`) overrides still take precedence — if you saved overrides there,
they will keep showing until updated.

### 2.2 Technical
- `src/server.ts`: `GET/HEAD` on any path ending in `/` (except `/`) → **301** to the slash-less
  URL, query string kept. One hop, no loop (verified locally: `/services/` → 301 `/services`).
- `og:image:width/height` (1200×630) emitted for the default share image.

### 2.3 Structured data
- WebSite: `alternateName: "buildcraft.tech"` (helps Google show the right site name given the
  Minecraft-mod collision).
- Person: `knowsLanguage` en/bn/hi (stated on /about) and `knowsAbout` (stack stated on /about).
- Service and CreativeWork: inline Organization node instead of a dangling `@id`.

### 2.4 Conversion tracking (GA4-ready, consent-respecting)
`trackEvent()` added to `src/lib/consent.ts`; events go through `gtag` and leave the browser only
after analytics consent (GA4 is loaded only then). No personal data is sent.
| Event | Fires when | Lead? |
| --- | --- | --- |
| `generate_lead` `{form_name: project_inquiry}` | inquiry accepted by the server or delivered by email (same branch that shows the success screen) | **Yes** — mark as key event |
| `generate_lead` `{form_name: 24_hour_challenge}` | challenge request completed | **Yes** |
| `contact_email_click` | any `mailto:` link clicked | No (intent) |
| `start_project_click` `{link_path}` | any link to `/contact` clicked | No (intent) |
Failed or duplicate submissions never reach these calls. The forms' own logic is untouched.

### 2.5 Verification run
`tsc --noEmit` ✔ · ESLint 0 errors (7 pre-existing warnings) · Prettier ✔ · Vitest 29/29 ✔ ·
local SSR check of titles, descriptions, JSON-LD (parsed) and the 301.

## 3. Performance (lab, before)

Method: Playwright on your Mac, Chrome, cache disabled. "Mobile" = 412×823, 4× CPU throttle,
150 ms RTT, 1.6 Mbps down. Single runs — treat as indicative.

| Page | Mode | TTFB | FCP | LCP | CLS | Long-task ms | JS kB | Img kB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/` | mobile | 1140 | 3164 | 3932 | 0.037 | 0 | 237 | 107 |
| `/work` | mobile | 374 | 1836 | 3100 | 0 | 74 | 226 | 343 |
| `/work/pinch-travel` | mobile | 742 | 2408 | 2508 | 0.003 | 0 | 238 | 208 |
| `/work/pinch-travel` | desktop | 707 | 844 | 1176 | 0 | 0 | — | 208 |

Desktop runs for `/` and `/work` hit cold workers (TTFB 9.4 s and 4.6 s) — repeated `curl`
probes show 0.1–2.2 s. **Biggest lever: server response time (TTFB)**, then render-blocking font
CSS. This pass changed no rendering path, so no "after" improvement is claimed; re-measure after
deploy with PageSpeed Insights and the Search Console CWV report.

## 4. Competitors & gap

Commercial results for the core terms are crowded with established agencies and marketplaces;
for example, "custom web application development for startups" returns agency service pages
such as Halo Lab, Ramotion, Binary Studio and Fruitful Code alongside Fiverr and Dribbble
listings; "Next.js development agency" is dominated by Clutch directory pages and specialist
agencies (e.g. Pagepro); "custom admin dashboard development" is mostly Fiverr/Upwork gigs;
"SaaS development company" is listicles (Upsilon, Purrweb, SolveIt, RaftLabs, TheCTOClub,
DesignRush). Patterns they share and BuildCraft lacks:
- **One URL per service** (BuildCraft has one /services page with anchors — anchors don't rank separately).
- **FAQ / cost / process content per service** answering buyer questions.
- **Case studies with problem → approach → result** narrative.
- **Directory presence** (Clutch, GoodFirms, DesignRush) — off-site, your side.
Where BuildCraft can realistically win first: admin-dashboard development (SERP is mostly gig
pages), "prototype to production" for Lovable/Bolt/Cursor apps and Supabase security (a real
offer on /about, low competition), the 24-hour redesign concept (unique), and founder-name /
"hire Next.js developer" terms via /about.

## 5. International strategy
- English only, one URL per topic, worldwide targeting; **no country pages, no hreflang**.
- Signals already present and accurate: "working with teams worldwide", Dhaka location in
  ProfessionalService, `areaServed: Worldwide`. No offices claimed elsewhere.
- Swiss (Romandy) work is a genuine cluster (many case studies are French-speaking Swiss businesses — Vevey, Blonay, Aigle, Monthey).
  If you want French-speaking Swiss clients, a real French version of /services + /work would
  justify hreflang `en`/`fr` — only if you will answer inquiries in French.
- Brand collision: use "BuildCraft studio" / "buildcraft.tech" consistently on Upwork, LinkedIn,
  GitHub, Clutch, so Google links the entity (sameAs already lists the profiles).
- In Search Console, do not set a geographic target (international audience).

## 6. Google ecosystem status (checked 28 Nov 2026, account deepjafry@gmail.com only)

**Update 28 Nov 2026, after deploy:** Search Console property `https://buildcraft.tech/` **verified** (HTML tag);
`/sitemap.xml` submitted (36 URLs, valid XML, 200 to Googlebot — status showed "Couldn't fetch" in the
first minutes, which is normal before the first read; re-check in 1–2 days). Indexing requested for `/`,
`/about` (both already indexed — refresh for new titles) and `/services`, `/work` (were "Discovered –
currently not indexed"). GA4 `G-2Z8E8DBKD4` is live: no requests before consent; after "Accept all" the
gtag loads and a page_view is sent (consent state granted); Realtime showed 1 active user.
Remaining: star `generate_lead` as a key event in GA4 (Admin → Events → Recent events) after the first
real inquiry arrives — the new GA UI only lists events it has received.


| Service | Finding | Next step (needs your approval) |
| --- | --- | --- |
| Search Console | URL-prefix property **https://buildcraft.tech/ added 28 Nov 2026** (was missing). HTML-tag code saved as `VITE_GOOGLE_SITE_VERIFICATION` in `.env`. **Not verified yet** — the tag must be live first. | Set the same variable in the hosting build env, deploy, then press **Verify** (Search Console → property → Settings → Ownership verification → HTML tag). Then submit `/sitemap.xml`. |
| GA4 | Property **"BuildCraft — buildcraft.tech"** (ID 566104878, account "Default Account for Firebase", Bangladesh time, USD, objectives: generate leads + understand traffic) with web stream `https://buildcraft.tech` → **Measurement ID `G-2Z8E8DBKD4`**, saved as `VITE_GA_MEASUREMENT_ID` in `.env`. Enhanced measurement left on (default). | Same variable in hosting env + deploy. After the first `generate_lead` arrives, mark it as a key event (Admin → Events). |
| Tag Manager | Page would not render in the in-app browser. Site has **no GTM snippet** (checked live HTML). | Not needed: direct gtag is already consent-gated. Adding GTM too would risk duplicate hits. |
| Business Profile | **0 businesses** on this account. | Only if you can verify as a service-area business without publishing an address you don't want shown. Optional. |
| Google Ads | This account has Ads customer **265-443-5105** sitting on the "Create your first campaign" setup screen — **no campaigns, no spend**. Nothing was entered or saved. | Keyword Planner needs a completed account; optional. No campaigns will be created. |
| Bing Webmaster | Not opened (needs a separate sign-in). | After GSC exists: Bing WMT → "Import from Google Search Console". |
| Rich Results Test | — | Run after deploy on `/`, `/services`, `/24-hour-challenge`, one `/work/…` URL. (All JSON-LD parses locally.) |

The only change made in any Google account: the Analytics "My email communications" pop-up
(it blocked the page) was closed with **"Untick all and save"** on deepjafry@gmail.com — the four
optional marketing-email boxes appeared unticked when the dialog opened. Earlier, one Google Ads
page opened under a different signed-in account (a client's "Become a Holiday Fixer" account);
it was only viewed, nothing was changed, and no other account was used after that.

Hosting: consider HTML edge caching (e.g. a Cloudflare cache rule / `s-maxage` + stale-while-revalidate for public GET pages) — needs your approval as it delays admin edits by the cache TTL. `/work/` 301 is now in code; no DNS change is needed.

## 7. Proposals that change visible content — need your approval
1. Home H1: keep the line, prepend a small kicker inside the H1, e.g. *"Web app & SaaS development studio"* (styled like the existing availability line). Highest on-page SEO gain available.
2. Split `/services` into four child URLs (`/services/web-applications`, …) each with a FAQ; keep `/services` as the hub with links. (New routes → added to `publicPaths` and sitemap.)
3. Expand 5–8 strongest case studies to 500–800 words with real problem/approach/outcome.
4. Self-host fonts (Latin subsets, `font-display: swap`, preload Unbounded).
5. A `/notes` (blog) section for the roadmap in `content-roadmap.md` — drafts only, published by you.

## 8. Outstanding — owner
| Item | Needs |
| --- | --- |
| GA4 ID + deploy env var | You (GA account + hosting) |
| GSC sign-in, sitemap submit, coverage review | You sign in; I can do the rest with approval per action |
| Bing WMT import | Your Microsoft sign-in |
| Directory listings (Clutch, GoodFirms, DesignRush) | You (off-site) |
| §7 proposals | Your approval |
| Deploy these changes | You (commit + deploy; nothing pushed) |
