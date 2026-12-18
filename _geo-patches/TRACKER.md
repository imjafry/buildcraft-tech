# GEO / LLM-visibility project — TRACKER (read this first)

> **For a new Claude session:** this file is the single source of truth for where the project stands. Read it fully, then `MASTER-PROMPT.md` (the owner's original brief and rules), then `README.md` (patch apply/rollback). Don't ask the owner for anything already answered here. Update this file at the end of every session (status, dates, decisions, next step).

Last updated: **2026-12-18 16:25 (Asia/Dhaka)** · Owner: Jafry Mondol Deep · Project folder: `/Users/jafrydeep/Projects/Personal/buildcraft-tech`

---

## 1. Where we are (one glance)

| Phase | Status |
|---|---|
| Phase 0 — inspection + baseline | ✅ Done (LLM baseline only partial, see §6) |
| Phase 1 — query universe + 15 money prompts | ✅ Done (`PHASE1-query-universe.md`, `phase1-prompts.csv`) |
| Code patches 02, 03, 04, 04b, 05, 06b, 09 | ✅ **Applied 2026-12-18** by Claude (owner asked) on new branch `geo/llm-visibility`, **uncommitted**, not deployed |
| Admin (CMS) edits | ✅ Done and live on 2026-12-14 |
| Owner's off-site actions (LinkedIn, Upwork, Cloudflare, quote permissions) | ⏳ Pending (§5) |
| **Phase 2 — entity graph engineering** | ▶️ **NEXT**. Owner replies "CONTINUE" to start |
| Phases 3–8 | Not started |

**Next action when the owner says CONTINUE:** start Phase 2 (§8).

---

## 2. Verified facts (source of truth; use exactly)

- **Name:** Jafry Mondol Deep (also "Jafry"). Structured data name must be exactly `Jafry Mondol Deep`.
- **Studio name:** **`Buildcraft Studio`** (lowercase c) in all copy, schema, profiles and directories. The short form "BuildCraft" is allowed **only in page titles**. "BuildCraft" (the Minecraft mod) appears only in disambiguation lines.
- **Website:** https://buildcraft.tech · positioning "We engineer digital products that scale."
- **Location:** **Dhaka, Bangladesh.** Fully remote, clients worldwide (Switzerland, UK named; Europe priority, Norway campaign running).
- **Team size:** **2–10** (owner's decision for LinkedIn). In copy we write, stay neutral on headcount ("founder-led: Jafry leads every project personally").
- **Experience:** 7+ years; building for the web since 2010.
- **Upwork (canonical URL everywhere):** https://www.upwork.com/freelancers/~01d69a42b78b6bb20f — `/freelancers/jafrydeep` is WRONG (doesn't resolve).
  - **Live-verified 2026-12-14:** Top Rated · 100% Job Success · 52 total jobs (50 completed, 2 in progress) · 2,548 hours (write "2,500+") · $50K+ earned · rate $30/hr. Always add "as of <month year>".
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
| `02-llms-txt/02-llms-txt.patch` | new `public/llms.txt` + `public/llms-full.txt` | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |
| `03-robots-ai-crawlers.patch` | AI-crawler groups in `public/robots.txt` | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |
| `04-seo-jsonld.patch` | `src/lib/seo.ts`: `ENTITY` constants; Person "Jafry Mondol Deep"; Org + WebSite "Buildcraft Studio"; canonical Upwork in sameAs; LinkedIn company; alumniOf; slogan | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |
| `04b-brand-name-other-files.patch` | `og:site_name` + provider/creator names → "Buildcraft Studio" (`__root.tsx`, `services.tsx`, `work.$slug.tsx`) | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |
| `05-entity-home.patch` | new `/jafry-mondol-deep` fact sheet (`src/routes/jafry-mondol-deep.tsx`), sitemap entry, "Quick facts" row on /about, llms links. **Needs 02 + 04 first** | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |
| `06-challenge-scope-note.patch` | hard-coded "Scope" note on /24-hour-challenge → C24-consistent | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted). **Live site currently contradicts itself until this is deployed** |
| `09-defaults-upwork-url.patch` | fallback Upwork URL in `src/data/defaults.ts` | Applied 2026-12-18 on `geo/llm-visibility` (uncommitted) |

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
- [x] Apply patches: done 2026-12-18 on branch `geo/llm-visibility` (uncommitted)
- [x] Local build + tests passed 2026-12-18 (131/9)
- [ ] Visual check in dev, commit, merge, deploy; then the post-deploy checks
- [ ] **Cloudflare:** confirm AI-bot blocking / Bot Fight Mode isn't overriding robots.txt
- [ ] **Upwork:** location Gazipur → **Dhaka** (Perplexity currently quotes "Gazipur"); add the Buildcraft Studio + C24 line to the overview (`06` §B6); remove skills Blockchain, Game, ERP Software, CRM Software
- [ ] **LinkedIn company page:** tagline + About text (`06` §B1); size 2–10 (owner's decision)
- [ ] **LinkedIn personal:** optionally add Forward Deployed Engineer (freelance) to Experience
- [ ] Send permission messages to Guedry / Barliya / Ahmed (`07`); when yes, Claude adds their quotes to `/jafry-mondol-deep` as a small patch
- [ ] Upwork review "Custom Portfolio Website" (Nov 2026, 5.0) → Admin → Testimonials (`07` §C), needing the full text from Upwork
- [ ] Run the 15 money prompts manually in Chrome **incognito** on ChatGPT + Gemini (~25 min) and paste the results into `phase1-prompts.csv` `baseline_*` columns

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
- **Patches only**: additive by default; never modify the owner's working tree, never commit/push/deploy, never touch `.output/` or branch `redesign/premium-studio`. Write patches + docs only into this untracked `_geo-patches/` folder. Keep the tree clean otherwise (`git status` should show only `?? _geo-patches/` plus ` M AGENTS.md`, the approved pointer, until the owner commits it). Don't edit `.gitignore`.
- Any change to an **existing** file needs the owner's explicit approval first (explain risk, show before/after). No dependency/config/env changes. Preserve design; reuse existing classes; no new CSS files.
- Verify every patch in a **throwaway copy in the cloud workspace** (not on the owner's Mac; the Mac-side VM disk is ~98% full). Method that worked: tar the source (exclude node_modules, .env, .git, .output, .wrangler, GITIGNORE, .tanstack, _geo-patches) into `_geo-patches/.scratch/`, stage it, extract in the cloud, `bun install --frozen-lockfile`, then `bun run build` (use `NITRO_PRESET=node-server` to serve locally with `node .output/server/index.mjs`), `npx tsc --noEmit`, `bun run lint`, `bun run test`; screenshots with Python Playwright + `/usr/bin/google-chrome`. **Delete the scratch tarball afterwards** (deletion needs a permission prompt). Then `git apply --check` each patch on the owner's repo.
- **Zero fabrication:** unknown → [ASK JAFRY]. No invented metrics/reviews/ratings/headcount claims. Stats always dated.
- **Browsers:** Chrome = the owner's logged-in Chrome, **read-only** inspection of Upwork/LinkedIn (no edits, no inbox/financial pages). **Never open extra Chrome windows** (no Playwright/automation browser on the owner's Mac). Never run LLM baseline prompts in his logged-in accounts. Admin edits are done in the **Claude app's built-in browser pane**; **the owner signs in himself** (Claude never types passwords).
- **Don't use SendUserFile for images.** The desktop app copies them into the project folder (`Claude outputs/`), which dirties the tree. Point the owner to `_geo-patches/screenshots/` instead.
- Ask questions **one at a time** (owner preference). Check his profiles/site first before asking; ask only when sources conflict or are silent.
- First line of every reply: what you're about to do. End each phase with: deliverables, decisions needed, one next action (<30 min), "Reply CONTINUE for Phase X".

## 8. Plan for the remaining phases (from MASTER-PROMPT, adapted)
- **Phase 2 — Entity graph** (NEXT):
  1. Canonical entity record (name variants, title, 25/60/120-word descriptions, knowsAbout, sameAs inventory + consolidation checklist).
  2. JSON-LD gap list beyond Patch 04: `Offer` price 0 on the 24-hour challenge Service; case-study `CreativeWork` review; `Article`/author pattern for future posts; `@id` graph map per template.
  3. Knowledge Panel / Wikidata readiness (honest: likely not yet eligible; build evidence first).
  4. Entity home is done (Patch 05).
- **Phase 3 — AI-readable architecture:** markdown mirrors, IndexNow, sitemap `lastmod` for static pages, Bing Webmaster + GSC checklist, CWV, **i18n preparation only** (hreflang plan, page priority: 24h challenge → services → fact sheet → about; Norwegian-first for Norway).
- **Phase 4 — Citation assets:** money pages (Hire a Next.js developer; Website redesign + 24h; React Native; cost guides with sourced ranges; fair comparisons), redesign cost estimator tool, original-data study (100 SMB site audit), case-study template, 40-question FAQ base.
- **Phase 5 — Third-party network (free tiers only):** Upwork title/overview/catalog rewrite (Lovable listing first; add a redesign + a "React web app → iOS/Android" listing), Contra profile + 24h service, Clutch / GoodFirms / DesignRush / TechBehemoths free profiles, Product Hunt launch of the 24h challenge, GitHub README, community plan.
- **Phase 6 — Reviews:** policy-compliant review requests (several recent Upwork contracts have no feedback), LinkedIn quote permissions, hallucination source-fix protocol (Gazipur, 4.64/22).
- **Phase 7 — Measurement:** weekly manual tracking sheet (15 money prompts × ChatGPT/Gemini incognito; Perplexity 2 per session), UTM scheme, AI-referrer detection, monthly report.
- **Phase 8 — Roadmap:** 30/60/90 days at ~5 hrs/week, risk register.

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
| `PHASE1-query-universe.md`, `phase1-prompts.csv` | 124 prompts, 15 money prompts, KPIs |
| `screenshots/` | Fact-sheet + /about screenshots |

## 10. Session log
| Date | What happened |
|---|---|
| 2026-12-14 | Phase 0 + 1 done; patches 02/03/04/04b/05/06b/09 built + verified; Admin edits done and live; tracker created; AGENTS.md pointer added (approved) |
| 2026-12-18 | Owner asked Claude to apply the patches: created branch `geo/llm-visibility` from `redesign/premium-studio`, applied all 7 in README order (all clean), nothing committed. Removed a stale empty `.git/index.lock` (from 2026-12-13). Owner granted delete permission for this. Mac disk 99% full (4.4 GB free) |
| 2026-12-18 16:21 | Owner ran `npm run build && npm run test` on `geo/llm-visibility`: build ✔ (cloudflare-module preset, `jafry-mondol-deep` chunk present), tests 131 passed / 9 skipped (= baseline). Next: dev-server visual check, commit, deploy, post-deploy checks |
