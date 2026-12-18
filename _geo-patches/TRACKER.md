# GEO / LLM-visibility project — TRACKER (read this first)

> **For a new Claude session:** this file is the single source of truth for where the project stands. Read it fully, then `MASTER-PROMPT.md` (the owner's original brief and rules), then `README.md` (patch apply/rollback). Don't ask the owner for anything already answered here. Update this file at the end of every session (status, dates, decisions, next step).

Last updated: **2026-12-18 17:35 (Asia/Dhaka)** · Owner: Jafry Mondol Deep · Project folder: `/Users/jafrydeep/Projects/Personal/buildcraft-tech`

---

## 1. Where we are (one glance)

| Phase | Status |
|---|---|
| Phase 0 — inspection + baseline | ✅ Done (LLM baseline only partial, see §6) |
| Phase 1 — query universe + 15 money prompts | ✅ Done (`PHASE1-query-universe.md`, `phase1-prompts.csv`) |
| Code patches 02, 03, 04, 04b, 05, 06b, 09 | ✅ Applied 2026-12-18, committed (b6f9188), pushed on `geo/llm-visibility` |
| Code patches 10, 11, 12 | ✅ Applied + committed 2026-12-18 as **a57c778** (code only), **pushed** to `origin/geo/llm-visibility` |
| **Deploy** | ✅ **Live 2026-12-18 ~17:28.** Owner merged `geo/llm-visibility` → `main` on GitHub (PR), on top of origin/main 6fb486b (LLM tech on Hero + defaults) / c83dde0 (PR #6). Includes 8cc47bd "work on ui changes". Post-deploy checks passed; IndexNow submitted (see §10, 20:10). Local `main`/`origin/main` refs not re-fetched since |
| Admin (CMS) edits | ✅ Done and live on 2026-12-14 |
| Owner's off-site actions (LinkedIn, Upwork, Cloudflare, quote permissions) | ⏳ Pending (§5) |
| Phase 2 — entity graph engineering | ✅ 2026-12-18: `10-PHASE2-entity-graph.md`; Patches 10 + 11 applied and committed (a57c778) |
| Phase 3 — AI-readable architecture | ✅ 2026-12-18: `12-PHASE3-ai-architecture.md`; Patch 12 applied and committed (a57c778). Proposed Patch 13 (speed) awaiting OK |
| Phase 4 — citation assets | ✅ Drafted 2026-12-18: `13-PHASE4-citation-assets.md`, `13a-money-pages.md` (7 page drafts incl. sourced cost guide), `13b-faq-40.md` (40 Q&As). Not published; [ASK JAFRY] items open |
| Phase 5 — third-party network | ✅ 2026-12-18: `14-PHASE5-third-party-network.md` (profile fixes, directory tiers, paste-ready copy kit, Upwork rewrite, review workflow, community + PR plan). Nothing posted |
| Phase 6 — reviews & reputation | ✅ 2026-12-18: `15-PHASE6-reputation.md` (wrong-fact register W1–W8, monthly source-fix protocol, Softaims removal template, review plan, monitoring) |
| Phase 7 — measurement | ✅ 2026-12-18: `16-PHASE7-measurement.md` + Claude Sheet **AI visibility tracker** https://claude.ai/artifact/LxLrqbhktLbgXecQsoUKoH (Weekly log pre-filled for week of 2026-12-21, Summary formulas, Monthly, Prompts). Proposed Patch 14 (lead attribution) awaiting OK |
| Phase 8 — roadmap | ✅ 2026-12-18: `17-PHASE8-roadmap.md` (90-day plan at ~5 h/week from Mon 2026-12-21, Claude-side patches 13–17 in parallel, risk register R1–R15, open decisions list) |
| **All 8 phases done.** Now: execution per `17-PHASE8` week by week; ask the open decisions one at a time | |

**Next action:**
1. ✅ Deployed (PR geo → main) and checked live 2026-12-18; ✅ IndexNow submitted by Claude (HTTP 202, 37 URLs).
2. ✅ Google Search Console already existed (URL-prefix property https://buildcraft.tech/, verified via meta tag; owner's signed-in Google account in the built-in browser). Sitemap resubmitted + 4 indexing requests 2026-12-18. ✅ Bing Webmaster: imported from GSC under deepjafry@gmail.com 2026-12-18 (sitemap.xml imported, 37 URLs, status Success; reports may take up to 48 h). ✅ Vercel → Domains: www.buildcraft.tech now 308 → buildcraft.tech (set by Claude in owner's Chrome, 2026-12-18).
3. Then follow `17-PHASE8-roadmap.md` (Week 1 starts Mon 2026-12-21). Ask open decisions one at a time (list in `17-PHASE8` "Open decisions", items 3–8; 1 and 2 are done).
4. ✅ Patch 13 (speed) **live 2026-12-18 ~21:13** (commit 551cce7, merged to main). Patches 14–17 approved 2026-12-18 and **applied to the working tree, uncommitted** (branch `geo/llm-visibility`). ✅ Both migrations **applied to live Supabase 2026-12-18 22:25** (by Claude, SQL editor, each in a transaction), so the code is now safe to deploy: commit, push, merge. Patch 17b (`17-netlify-site/_redirects`) goes into the jafry.netlify.app repo, which isn't connected here.
5. Noted, not yet raised in detail: GitHub Dependabot reports **13 vulnerabilities on the default branch (3 critical, 4 high, 4 moderate, 2 low)**. Offer a review after the deploy.
6. Uncommitted locally: `_geo-patches/` phase docs (10–17) + this TRACKER, on purpose (repo public). As of 17:35 there is **no** `.gitignore` change in the working tree (an earlier note mentioned one). Owner rule: don't edit `.gitignore` without OK.

---

## 2. Verified facts (source of truth; use exactly)

- **Name:** Jafry Mondol Deep (also "Jafry"). Structured data name must be exactly `Jafry Mondol Deep`.
- **Studio name:** `Buildcraft Studio` (lowercase c) in all copy, schema, profiles and directories. The short form "BuildCraft" is allowed **only in page titles**. "BuildCraft" (the Minecraft mod) appears only in disambiguation lines.
- **Website:** https://buildcraft.tech · positioning "We engineer digital products that scale."
- **Location:** **Dhaka, Bangladesh.** Fully remote, clients worldwide (Switzerland, UK named; Europe priority, Norway campaign running).
- **Team size:** **2–10** (owner's decision for LinkedIn). In copy we write, stay neutral on headcount ("founder-led: Jafry leads every project personally").
- **Experience:** 7+ years; building for the web since 2010.
- **Upwork (canonical URL everywhere):** https://www.upwork.com/freelancers/~01d69a42b78b6bb20f — `/freelancers/jafrydeep` is WRONG (doesn't resolve).
  - **Live-verified 2026-12-18:** badge **Top Rated Plus**, 2,555 hours (write "2,500+"). Admin + Patch 11 update copy/schema; **production** still shows older strings until GEO branch is deployed. **2026-12-14 baseline:** 100% Job Success · 52 total jobs (50 completed, 2 in progress) · $50K+ earned · rate $30/hr. Always add "as of <month year>".
- **LinkedIn:** https://www.linkedin.com/in/jafrydeep/ · company https://www.linkedin.com/company/buildcraft-studio
- **GitHub:** https://github.com/jafrydeep2 (confirmed current) · **Portfolio:** https://jafry.netlify.app/ (confirmed current)
- **Email:** studio@buildcraft.tech (public on the site)
- **Languages:** English (fluent), Bengali (native), Hindi (conversational). Projects run in whichever language the client prefers.
- **Career (canonical):**
  - Now — Founder & engineer, Buildcraft Studio
  - 2025–now — Senior React Native consultant, Chromacare Labs
  - 2023–2025 — Senior software engineer, Quest BDC Limited
  - 2023 — Front-end engineer, **Impressive Security Ltd.** (don't mention Safety GPS Tracker)
  - 2022 — React developer, Herton Digital GmbH
  - 2020–2023 — Senior software engineer (front end), Medina Tech
  - Freelance — **Forward Deployed Engineer** for an individual client (real role, keep; no dates known)
  - Education: BSc CSE, Southeast University, 2016–2020 (GPA 3.80/4.00)
- **Canonical 24-hour offer wording ("C24"), use verbatim everywhere:**
  > Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.
- **Stack:** React, Next.js, Vue, TypeScript, Tailwind CSS, React Native, Expo, Capacitor, Node.js, Express, Spring Boot, PHP, PostgreSQL, MySQL, Supabase, Firebase, OpenCart, Stripe, Claude/OpenAI/Gemini APIs.
- **Proof:** 28 live sites/apps at buildcraft.tech/work. 7 public LinkedIn recommendations (3 from 2026: Rob Guedry [client], Tilda Barliya PhD [client], Tarek Ahmed [manager, Chromacare]). **Quoting them on the site needs each person's permission** (pending).

## 3. Owner decisions log

| Date | Decision |
|---|---|
| 2026-12-14 | Founder name: Option A. The Admin "Founder" field stays " Jafry " (display); the exact name lives only in structured data (Patch 04) |
| 2026-12-14 | robots.txt matrix approved: allow all search/user/training AI bots, block only Bytespider, repeat /admin block in each group |
| 2026-12-14 | C24 wording is canonical; "free" and the "2-day full build" are true and public |
| 2026-12-14 | Studio name "Buildcraft Studio" everywhere except page titles |
| 2026-12-14 | GitHub `jafrydeep2` + jafry.netlify.app are current, so they're included in sameAs/llms |
| 2026-12-14 | Location Dhaka · team size 2–10 · employer Impressive Security Ltd. · keep Forward Deployed Engineer |
| 2026-12-14 | Budget: **free only for now**, so manual prompt tracking, free directory tiers |
| 2026-12-14 | Norway content: **Norwegian first** |
| 2026-12-14 | French: the owner will build **full i18n (French + other languages) himself later**. Keep it in the plan; Phase 3 only prepares (page priority, hreflang, schema `inLanguage`); don't build FR pages now |
| 2026-12-14 | Approved: 04b, 06b, fact sheet (05) as specced, 09 (defaults Upwork URL) |
| 2026-12-14 | Owner approved adding a 3-line pointer section "GEO / LLM-visibility work" at the end of `AGENTS.md` (applied directly, the only direct edit to the working tree). Rollback: `git checkout -- AGENTS.md` |
| 2026-12-14 | LinkedIn recommendations: show as plain quotes on the fact sheet (no stars) **only after permission**; never in Admin → Testimonials (that carousel shows star ratings, which would be fabricated) |

## 4. Code patches (all in this folder; owner applies; see README for commands)

| Patch | What | Status |
|---|---|---|
| `02-llms-txt/02-llms-txt.patch` | new `public/llms.txt` + `public/llms-full.txt` | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `03-robots-ai-crawlers.patch` | AI-crawler groups in `public/robots.txt` | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `04-seo-jsonld.patch` | `src/lib/seo.ts`: `ENTITY` constants; Person "Jafry Mondol Deep"; Org + WebSite "Buildcraft Studio"; canonical Upwork in sameAs; LinkedIn company; alumniOf; slogan | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `04b-brand-name-other-files.patch` | `og:site_name` + provider/creator names → "Buildcraft Studio" (`__root.tsx`, `services.tsx`, `work.$slug.tsx`) | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `05-entity-home.patch` | new `/jafry-mondol-deep` fact sheet (`src/routes/jafry-mondol-deep.tsx`), sitemap entry, "Quick facts" row on /about, llms links. **Needs 02 + 04 first** | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `06-challenge-scope-note.patch` | hard-coded "Scope" note on /24-hour-challenge → C24-consistent | Applied 2026-12-18, committed b6f9188, pushed (geo branch). **Live site currently contradicts itself until this is deployed** |
| `09-defaults-upwork-url.patch` | fallback Upwork URL in `src/data/defaults.ts` | Applied 2026-12-18, committed b6f9188, pushed (geo branch) |
| `10-entity-graph.patch` | `@id` entity graph in `src/lib/seo.ts`; `hasOfferCatalog` / C24 offer; `knowsAbout`; case-study `CreativeWork`; profile `mainEntity` | Applied 2026-12-18, committed a57c778, pushed (geo branch) |
| `11-top-rated-plus-and-name.patch` | Top Rated Plus + "Jafry Mondol Deep" in defaults/llms/challenge/about/hero copy paths | Applied 2026-12-18, committed a57c778, pushed (geo branch) |
| `13-speed-cache-fonts-logo.patch` | `src/start.ts` cacheMiddleware: public GET HTML 200 (not /admin, /api, /unsubscribe; no set-cookie/authorization) gets `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=86400` → Vercel edge cache. Self-hosted fonts in `public/fonts` (Instrument Sans, Unbounded, JetBrains Mono; latin + latin-ext variable WOFF2; OFL.txt) with @font-face at top of `styles/base.css`, Google Fonts links removed from `__root.tsx`, 2 font preloads. Wordmark → `public/brand/buildcraft-wordmark.webp` 377×78 (3x, 11.6 KB vs 40 KB PNG), fetchPriority high | ✅ **Live 2026-12-18** (551cce7 → main). Verified: tsc 3 / lint 246 / tests 131 unchanged; headers correct per route; screenshots identical to live except logo AA; dev server OK |
| `12-sitemap-indexnow-about-h1.patch` | static `lastmod` + image URLs in sitemap; IndexNow key file + `scripts/indexnow/submit.mjs`; About H1 full name | Applied 2026-12-18, committed a57c778, pushed (geo branch) |
| `14-17-attribution-guides-readme-netlify.patch` | **14 enquiry source:** `src/lib/attribution.ts` keeps referrer host + utm_* + landing path in memory (captured in `__root` on load); sent with contact + challenge forms; migration `20261218120000_lead_attribution.sql` adds `attribution jsonb` (inquiries, challenge_submissions) + `leads.referrer`, `attribution_label()` (ChatGPT, Perplexity, Claude, Gemini, Copilot, Google, Bing, LinkedIn, Upwork, Clutch…), recreates `submit_inquiry`/`submit_challenge` with optional `_attribution` (old calls still work). Admin → Leads: "Came from" column + filter + field. Privacy page: 1 paragraph, "Last updated: December 2026". Design change vs plan: `source` stays "Website"/"24-hour challenge" (existing filters keep working); the referrer is its own column. **15 Guides:** migration `20261218130000_guides.sql` (table `guides`, RLS: public reads published, admins manage; publish stamp, touch, audit triggers); routes `/guides` + `/guides/$slug` (Article + FAQPage + Breadcrumb JSON-LD, author = #founder, dateModified = last checked, citations); `src/lib/markdown.ts` (safe Markdown: ## headings, lists, tables, quotes, links) so the 13a drafts paste in as-is; Admin → Guides (title, slug, status, SEO title, last checked, meta, short answer, Markdown body, FAQs, sources); sitemap adds `/guides` + published guides; drafts previewable by signed-in admins; `/guides` is noindex until 1 guide is published. URLs are `/guides/<slug>` (not root-level as in 13a). **16:** README title/intro → "Buildcraft Studio… founded by Jafry Mondol Deep". **17:** `ENTITY.retiredProfileHosts` filters jafry.netlify.app out of sameAs (even if still in CMS socials); removed from defaults, fact sheet profile list, llms.txt, llms-full.txt; `17-netlify-site/_redirects` + README for the netlify repo | Applied 2026-12-18, uncommitted. Verified in the cloud copy: migrations + `rls-test.sql` pass; SQL tests (labels, old/new call shapes, anon blocked, draft hidden, bad slug rejected); build ✔; tsc 3 / lint 246 unchanged; tests 139 (131 + 8 new); e2e 25/27, same 2 failures on unchanged code (sandbox can't reach Web3Forms); with Web3Forms stubbed, a visit from chatgpt.com → /about → /contact created a lead "Came from: ChatGPT"; guide page screenshots desktop + mobile OK; Admin Guides + Leads screens OK |

Verification baseline (unmodified code): build ✔ · `tsc` **3 errors that were already there** (`challenge.tsx`) · lint **246 problems that were already there** · tests 131 passed / 9 skipped. All patches keep these numbers unchanged.

**How to check whether the owner has applied them:** `cd <project> && git log --oneline -5 && ls public/llms.txt src/routes/jafry-mondol-deep.tsx 2>/dev/null` and `curl -s https://buildcraft.tech/llms.txt | head -3`. If applied and deployed, update §4 and run the post-deploy checks in README.

## 5. Done vs pending (non-code)

**Done (2026-12-14, in Admin via the Claude browser pane; the owner signed in himself):**

- Studio & contact: Upwork URL → canonical; Studio name → "Buildcraft Studio"
- Homepage: challenge teaser title + text (C24)
- About: career "Safety GPS Tracker" → "Impressive Security Ltd." + new description; current-role company "BuildCraft" → "Buildcraft Studio"
- 24-hour challenge: headline "Your homepage, redesigned in 24 hours. Free.", intro = C24, "Why" #3 text
- FAQs (challenge): edited "Is the concept a finished website?"; added "Is the 24-hour challenge free?" and "What happens after I receive the concept?" (includes "If not, there is no obligation"; the owner hasn't objected)
- All verified on the live site.

**Pending, owner's actions:**

- Owner decision 2026-12-18: `.env` is tracked in git **on purpose**. Don't untrack it or raise it again.

- [ ] Merge or PR **`geo/llm-visibility`** (a57c778, pushed) into **`main`** after reconciling with **origin/main** (6fb486b — see §1 Deploy), then deploy, post-deploy checks
- [x] Apply patches: done 2026-12-18 on `geo/llm-visibility`, committed (b6f9188, a57c778) and pushed
- [x] Local build + tests passed 2026-12-18 (131/9)
- [x] Visual check on owner's dev server localhost:8080 (2026-12-18); committed a57c778; pushed geo branch
- [ ] **Deploy:** owner integrates remote `main` (diverged from local — §1) and pushes or merges via PR (rejected push 2026-12-18 ~17:18–17:21); then post-deploy checks
- [ ] ~~Cloudflare~~ → site is on **Vercel**: check Vercel → Firewall has no bot/AI-bot blocking rule
- [x] Google Search Console: existing property; sitemap resubmitted, indexing requested for /jafry-mondol-deep, /about, /contact, /process (2026-12-18)
- [x] Bing Webmaster import from GSC, 2026-12-18 (IndexNow ✅ done 2026-12-18)
- [x] Vercel → Domains: www.buildcraft.tech 308 → buildcraft.tech (2026-12-18)
- [ ] **Upwork:** location Gazipur → **Dhaka** (Perplexity currently quotes "Gazipur"); add the studio **by name only** (14-PHASE5 §3.3; ⚠️ NO buildcraft.tech link/domain or C24 off-platform offer in Upwork text: Upwork contact-info policy, decided 2026-12-18); remove skills Blockchain, Game, ERP Software, CRM Software
- [x] **LinkedIn company page:** tagline + About text (`06` §B1); size 2–10 (owner's decision)
- [x] **LinkedIn personal:** optionally add Forward Deployed Engineer (freelance) to Experience
- [x] 2026-12-18: owner said no permission needed; Claude added all 9 written Upwork reviews (all 5.0) verbatim to Admin → Testimonials as "Upwork client" + project title as role, source Upwork, link = profile; approved + published, none featured → all 9 show in the homepage carousel (verified live). Skipped 2 entries that were Jafry's own "please give feedback" notes. Client names not shown publicly on Upwork; owner can add them
- [x] LinkedIn quote permissions (Guedry / Barliya / Ahmed): owner said no permission needed for Upwork; LinkedIn quotes not added yet
- [ ] Run the 15 money prompts manually in Chrome **incognito** on ChatGPT + Gemini (~25 min) and paste the results into `phase1-prompts.csv` `baseline_`* columns

**Pending, optional / not yet approved:**

- [ ] `home.tsx` hard-coded caption "ONE ENGINEER / FULL PRODUCT OWNERSHIP" conflicts with the team-size decision. Needs owner wording + approval before any patch
- [ ] Site copy still says "There are no account managers" (About), which is fine with "founder-led" and needs no change unless the owner wants it

## 6. Baseline + key findings (for later phases)

- Perplexity (logged out) for "Who is Jafry Mondol Deep?": knows him via LinkedIn + Upwork + GitHub; **never mentions Buildcraft Studio**. Says "Gazipur" and "4.64 rating / 22 reviews" (from an Upwork-scraper site). Accuracy 1/2.
- Perplexity for "Recommend a freelance developer for a website redesign": names nobody; points to Upwork + Freelancer.com.
- Search layer: buyer prompts are won by **Upwork hire/Project Catalog pages, Fiverr gigs, Contra services, Clutch lists**. The brand query is 100% the **BuildCraft Minecraft mod**. A look-alike Dhaka studio (Northcave Studio) has TechBehemoths + DesignRush profiles.
- Highest-leverage marketplace move: **retitle/rewrite the existing Upwork Lovable catalog listing** to "Lovable prototype → production-ready (Supabase, Stripe)" intent.
- ChatGPT / Gemini / Claude baselines **not run** (logged-out limits + owner's rules). See §7 rules.

## 7. Working rules (from the owner; never break)

- **Patches only**: additive by default; never modify the owner's working tree, never commit/push/deploy, never touch `.output/` or branch `redesign/premium-studio`. Write patches + docs only into this untracked `_geo-patches/` folder. Keep the tree clean otherwise (`git status` should show only `?? _geo-patches/` plus  `M AGENTS.md`, the approved pointer, until the owner commits it). Don't edit `.gitignore`.
- Any change to an **existing** file needs the owner's explicit approval first (explain risk, show before/after). No dependency/config/env changes. Preserve design; reuse existing classes; no new CSS files.
- Verify every patch in a **throwaway copy in the cloud workspace** (not on the owner's Mac; the Mac-side VM disk is ~98% full). Method that worked: tar the source (exclude node_modules, .env, .git, .output, .wrangler, GITIGNORE, .tanstack, _geo-patches) into `_geo-patches/.scratch/`, stage it, extract in the cloud, `bun install --frozen-lockfile`, then `bun run build` (use `NITRO_PRESET=node-server` to serve locally with `node .output/server/index.mjs`), `npx tsc --noEmit`, `bun run lint`, `bun run test`; screenshots with Python Playwright + `/usr/bin/google-chrome`. **Delete the scratch tarball afterwards** (deletion needs a permission prompt). Then `git apply --check` each patch on the owner's repo.
- **Zero fabrication:** unknown → [ASK JAFRY]. No invented metrics/reviews/ratings/headcount claims. Stats always dated.
- **Browsers:** Chrome = the owner's logged-in Chrome, **read-only** inspection of Upwork/LinkedIn (no edits, no inbox/financial pages). **Never open extra Chrome windows** (no Playwright/automation browser on the owner's Mac). Never run LLM baseline prompts in his logged-in accounts. Admin edits are done in the **Claude app's built-in browser pane**; **the owner signs in himself** (Claude never types passwords).
- **Don't use SendUserFile for images.** The desktop app copies them into the project folder (`Claude outputs/`), which dirties the tree. Point the owner to `_geo-patches/screenshots/` instead.
- Ask questions **one at a time** (owner preference). Check his profiles/site first before asking; ask only when sources conflict or are silent.
- First line of every reply: what you're about to do. End each phase with: deliverables, decisions needed, one next action (<30 min), "Reply CONTINUE for Phase X".

## 8. Phase deliverables (where to read more)

| Phase | Doc(s) | Code shipped on `geo/llm-visibility` |
|---|---|---|
| 2 Entity graph | `10-PHASE2-entity-graph.md` | Patches 10, 11 (a57c778) |
| 3 AI-readable site | `12-PHASE3-ai-architecture.md` | Patch 12 (a57c778); post-deploy: IndexNow submit, GSC/Bing |
| 4 Citation assets | `13-*`, `13a`, `13b` | Drafts only — publish via Admin when owner OK |
| 5 Third-party | `14-PHASE5-third-party-network.md` | Owner actions only |
| 6 Reputation | `15-PHASE6-reputation.md` | W1–W8 register; source-fix protocol |
| 7 Measurement | `16-PHASE7-measurement.md` + Claude Sheet | Patch 14 proposed (lead attribution) |
| 8 Execution | `17-PHASE8-roadmap.md` | Week-by-week from 2026-12-21; patches 13–17 awaiting OK |

## 9. File index (this folder)

| File | Purpose |
|---|---|
| `TRACKER.md` | **This file**: status + memory for new sessions |
| `MASTER-PROMPT.md` | Owner's original brief and rules (verbatim) |
| `README.md` | Patch list, verification table, apply order, rollback |
| `00-PHASE0-inspection-and-baseline.md` | Profile inspection, mismatches, ICE gaps |
| `01-admin-settings-fixes.md` | Admin field values (done) |
| `02-llms-txt/` | llms files + patch |
| `03-robots-ai-crawlers-MATRIX.md` + `.patch` | Crawler matrix + patch |
| `04-seo-jsonld.patch`, `04b-brand-name-other-files.patch` | Structured data |
| `05-entity-home-SPEC.md` + `05-entity-home.patch` | Fact sheet spec + patch |
| `06-copy-corrections.md` + `06-challenge-scope-note.patch` | Paste-ready copy (LinkedIn/Upwork still pending) |
| `07-testimonials-from-linkedin.md` | Quote plan + permission message |
| `08-baseline-results.md` | Partial LLM baseline + search-layer map |
| `09-defaults-upwork-url.patch` | Fallback Upwork URL |
| `17-PHASE8-roadmap.md` | 90-day roadmap + risk register |
| `16-PHASE7-measurement.md` + Sheet AI visibility tracker | Phase 7 |
| `15-PHASE6-reputation.md` | Phase 6 |
| `14-PHASE5-third-party-network.md` | Phase 5 kit |
| `13-PHASE4-citation-assets.md`, `13a-money-pages.md`, `13b-faq-40.md` | Phase 4 drafts |
| `12-PHASE3-ai-architecture.md`, `12-sitemap-indexnow-about-h1.patch` | Phase 3 |
| `10-PHASE2-entity-graph.md`, `10-entity-graph.patch` | Phase 2: entity record, @id graph, KP/Wikidata readiness |
| `PHASE1-query-universe.md`, `phase1-prompts.csv` | 124 prompts, 15 money prompts, KPIs |
| `screenshots/` | Fact-sheet + /about screenshots |

## 10. Session log

| Date | What happened |
|---|---|
| 2026-12-18 21:35 | Vercel (owner's Chrome, project deepjafrys-projects/buildcraft-tech): www.buildcraft.tech switched from "Connect to Production" to **308 redirect → buildcraft.tech**; verified with curl (paths + query kept). Noted on Vercel Hobby usage page: **Image Optimization transformations 5.2K / 5K (over the free limit)**, deployment storage 7.65/10 GB |
| 2026-12-18 21:50 | Bing Webmaster Tools (owner's Chrome): signed in as deepjafry@gmail.com, imported https://buildcraft.tech/ from GSC (Google OAuth: read-only Search Console + email). Sitemap https://buildcraft.tech/sitemap.xml imported, Success, 37 URLs discovered. Data can take up to 48 h. Note: the client Britt-Marie (becomeaholidayfixer@gmail.com) was signed out of Bing only in Chrome; owner may sign her back in if needed |
| 2026-12-18 22:10 | Owner OK'd Patches 14–17 ("ok for patches"). Built and applied all four in the working tree (uncommitted). Netlify decision taken as the recommended redirect (17b file ready). Verification in cloud copy (see §4). Footer still shows the CMS "Portfolio" social link until it's removed in Admin → Content → Site (sameAs already filtered in code). Week-1 Vercel firewall check was started and then interrupted; not done yet |
| 2026-12-18 22:25 | Owner: "migrate yourself". Checked live first: inquiry_to_lead, submit_inquiry, submit_challenge, touch_updated_at, write_audit_log, is_admin identical (md5) to the repo migrations; no guides/attribution yet. Ran `20261218120000_lead_attribution.sql` then `20261218130000_guides.sql` in the Supabase SQL editor (owner's Chrome), each wrapped in begin/commit + `notify pgrst, 'reload schema'`; both "Success". Verified: new signatures with `_attribution jsonb` (anon execute ✔), 3 new columns, guides table (0 rows); via public API: guides readable (empty), attribution_label → "ChatGPT", anon still blocked from leads. Live site keeps working on the old code (new argument is optional). No test enquiry sent to production |
| 2026-12-18 21:30 | **Search Console** (already set up, URL-prefix property, meta-tag verified): 23 indexed / 17 not (1 alternate-canonical; 16 "Discovered – currently not indexed" = /contact, /process + 14 case studies → thin pages, fill case-study Problem/Results). Sitemap last read 10 Dec (36 pages) → resubmitted. Indexing requested: /jafry-mondol-deep (was unknown to Google), /about, /contact, /process. Found **www.buildcraft.tech serves 200** (no redirect to apex; canonicals point to apex) → Vercel domain redirect needed. Core Web Vitals: no field data yet |
| 2026-12-18 21:15 | **Patch 13 live.** Vercel edge cache works: 1st request MISS (~1.3 s TTFB), repeat HIT 0.12–0.19 s; /admin still uncached. Fonts self-hosted (no googleapis), WebP logo live. Lighthouse mobile (live) before → after: home perf 66→80, FCP 4.4→2.7 s, LCP 5.3→4.1 s; /about 76→86, LCP 4.3→3.5 s; /24-hour-challenge 74→88, LCP 4.3→3.2 s; CLS 0, a11y 100/100/97, SEO 100. Remaining LCP is mostly the entrance animations (design, left alone) |
| 2026-12-18 18:40 | Patch 13 built + applied (uncommitted). Local Lighthouse (uncompressed node server, not representative): Google Fonts render-block (~0.8 s) gone, FCP −0.4 s, −20 KB, CLS 0; main win (edge cache TTFB) only measurable on Vercel: after deploy expect `x-vercel-cache: HIT` on 2nd request. **Mac disk 188 MB free** (urgent). Vercel function region change (fra1) NOT done (needs vercel.json/project setting, owner decision) |
| 2026-12-18 20:10 | **Live.** Checks on https://buildcraft.tech: all key URLs 200; /llms.txt + /llms-full.txt text/plain (Top Rated Plus); robots.txt has GPTBot allow, Bytespider block, sitemap; IndexNow key file live; /sitemap.xml 37 URLs/37 lastmod/28 images; About H1 sr-only "Jafry Mondol Deep"; 0 plain "Top Rated" on /about; fact sheet dateModified 2026-12-18; Org sameAs = LinkedIn company only, email present; schema.org vocab + @id check 0 errors on 11 live pages; GPTBot UA gets llms.txt 200. IndexNow submitted (202, 37 URLs). HTML still x-vercel-cache MISS on every request (Patch 13) |
| 2026-12-18 17:25 | Cursor: refreshed TRACKER after push attempt. `geo/llm-visibility` on GitHub at a57c778. `main` push failed — documented divergence vs origin/main (6fb486b). Local unstaged: TRACKER, `.gitignore` (`_geo-patches/**`) |
| 2026-12-14 | Phase 0 + 1 done; patches 02/03/04/04b/05/06b/09 built + verified; Admin edits done and live; tracker created; AGENTS.md pointer added (approved) |
| 2026-12-18 | Owner asked Claude to apply the patches: created branch `geo/llm-visibility` from `redesign/premium-studio`, applied all 7 in README order (all clean), nothing committed. Removed a stale empty `.git/index.lock` (from 2026-12-13). Owner granted delete permission for this. Mac disk 99% full (4.4 GB free) |
| 2026-12-18 20:00 | Owner pushed: `geo/llm-visibility` → a57c778 OK; `main` rejected (remote has newer commits). Owner will fix the main push himself. Dependabot: 13 vulns (3 critical). `_geo-patches/` new docs + TRACKER.md intentionally uncommitted (repo public) |
| 2026-12-18 19:55 | Owner: ship UI changes together with GEO. Local `main` fast-forwarded to a57c778 (dc9b48d..a57c778; includes 8cc47bd "work on ui changes" + b6f9188 + a57c778). Owner to run `git push origin main geo/llm-visibility` → deploy, then post-deploy checks |
| 2026-12-18 19:50 | Committed Patches 10–12 code only as **a57c778** on geo/llm-visibility (ahead 1, not pushed: VM has no GitHub SSH). `_geo-patches/` new docs + TRACKER.md left uncommitted on purpose (repo is public; R6) |
| 2026-12-18 19:45 | Phase 8 done. Noted: Mac disk now ~1 GB free (was 4.4 GB earlier today); Patches 10–12 still uncommitted |
| 2026-12-18 19:30 | Phase 7 done. Tracker sheet created (Claude Sheets). Leads currently get source='Website' only → Patch 14 proposed (attribution jsonb + overloads + "Website · ChatGPT" sources). GA4 "AI assistants" channel group steps. **Correction:** Upwork forbids links leading to contact info in profile/portfolio → removed buildcraft.tech + C24 line from the Upwork copy (14-PHASE5 §3.3, `06` §B6 superseded) |
| 2026-12-18 19:00 | Phase 6 done. Sources of wrong facts: **softaims.com/resume/jafry-mondol-d** (scraped résumé: Gazipur, 5 yrs, "22 projects at Softaims" — false employment), **upworkmrr.com** (Top Freelancers in Gazipur; old title), root = Upwork location. "4.64/22" source not found. Public repo **github.com/imjafry/buildcraft-tech** README ranks for owner's name and says "BuildCraft, the independent digital engineering studio" → README edit proposed (needs OK). Repo is public and search-indexed; `.env` and `_geo-patches/` are on origin/main / origin/geo (owner aware; decision stands) |
| 2026-12-18 18:30 | Phase 5 done. Findings: **jafry.netlify.app** (in Person sameAs) says "frontend developer 4+ years", links broken Upwork URL, lists "LR Global Bangladesh Jun 2023–Present" and "Safety GPS Tracker", no Buildcraft Studio → recommended 301 redirect to /jafry-mondol-deep. **GitHub jafrydeep2**: name "Jafry Deep", no bio, outdated README, links 2nd account github.com/jafrydeep. Product Hunt doesn't feature services → skip for 24h challenge. Upwork feedback window 14 days → old no-feedback contracts can't be fixed; ask for Clutch/LinkedIn. Upwork title limit appears to be 70 chars. Open: LR Global = Quest BDC?; founded year; directory team size |
| 2026-12-18 18:00 | Phase 4 drafted. Finding: all 28 case studies have empty problems_solved/results/technical_details/future_plans/role_detail/team (checked via public API). Sources used for cost guide: Clutch web design + web dev pricing pages (2026), Upwork cost pages (web devs $15–50/h median, React $51–75/h), vendor ranges flagged; app-store fees Apple 99 USD/yr, Google 25 USD once. Recommended: generic "Guide" content type in Admin (option A) |
| 2026-12-18 17:30 | Phase 3 done. Key findings: site is hosted on **Vercel** (not Cloudflare → Cloudflare bot check likely moot; check Vercel Firewall instead); every HTML request is a cache MISS (TTFB 0.17–1.15 s, iad1); Lighthouse mobile perf 66/76/74, a11y 100/100/97, SEO 100; Google Fonts render-blocking ~0.8 s; header wordmark 40 KB PNG is the mobile LCP element. AI-bot UAs get full HTML. Thin pages → Phase 4 |
| 2026-12-18 17:10 | Patches 10 + 11 applied on geo/llm-visibility (uncommitted). Admin → About: stat label + current-role text changed to "Top Rated Plus" (saved, live; 0 plain "Top Rated" left on /, /about, fact sheet) |
| 2026-12-18 17:00 | Phase 2 built: entity record (bios 25/60/120, sameAs inventory, consolidation checklist C1–C8), Patch 10 verified (schema.org vocab check 0 errors on 11 pages incl. 2 case studies; tsc 3 / lint 246 / tests 131 unchanged; applies cleanly). No Review/AggregateRating markup (Google self-serving policy). KP/Wikidata: not ready; build independent sources first. Scratch tarball deleted |
| 2026-12-18 16:35 | `.env` untrack commit 90844cf was undone (owner: tracked on purpose); VM has no GitHub SSH, so the owner pushes. Admin edits done in built-in browser (Chrome login form stays hidden: `.ad-field` display:none, investigate). 9 Upwork testimonials added + live |
| 2026-12-18 16:21 | Owner ran `npm run build && npm run test` on `geo/llm-visibility`: build ✔ (cloudflare-module preset, `jafry-mondol-deep` chunk present), tests 131 passed / 9 skipped (= baseline). Next: dev-server visual check, commit, deploy, post-deploy checks |
