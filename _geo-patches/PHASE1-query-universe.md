# Phase 1 — Query universe & money prompts (2026-12-14)

Inputs: Phase 0 inspection, the partial logged-out baseline (`08-baseline-results.md`) and the search-layer map.
The full prompt list (124 prompts, 9 clusters, with retrieval pathway / likely sources / asset / landing URL / baseline columns) is in **`phase1-prompts.csv`**.
Name rule applied: "Buildcraft Studio" in all copy; "BuildCraft" only in page titles and in the collision-test prompt.

## 1. What the baseline tells us (three findings that drive this phase)
1. **The buyer prompts are won by marketplace listings, not by people.** For head terms, Perplexity named nobody and sent the buyer to Upwork and Freelancer.com. The search layer behind every hire/problem/stack prompt is dominated by **Upwork hire pages and Project Catalog listings, Fiverr gigs, Contra services and Clutch lists**. → Your fastest route into answers is **your marketplace listings** (Upwork catalog + Contra), not new pages on buildcraft.tech.
2. **You exist as a person but not as a studio.** Perplexity resolves "Jafry Mondol Deep" (from LinkedIn, Upwork and GitHub `jafrydeep2`), with some errors: Gazipur, "4.64 / 22 reviews", "Forward Deployed Engineer". It never connects you to Buildcraft Studio, and a brand search returns only the Minecraft mod. → Entity work (Patches 04/05 + profile consistency) comes before any content push.
3. **Your best-differentiated offer has direct, indexed competitors.** "Free 24-hour redesign" results are Fiverr, Contra, Product Hunt and Huntscreens listings. → Put the C24 offer **on those platforms** (Contra service, Product Hunt launch), not only on your site.

## 2. Taxonomy (124 prompts)
| Cluster | # | Intent | Primary retrieval pathway | What gets cited today | Asset we need | Landing |
|---|---|---|---|---|---|---|
| Direct hire | 16 | "Recommend / who can build…" | Marketplace + directory retrieval; entity knowledge for named recommendations | Upwork hire & catalog, Toptal, Contra, Fiverr, Clutch | Upwork profile + 3–4 catalog listings matched to these intents; Contra profile; one money page per core service | /services → planned service pages |
| Problem-first | 16 | "My site is outdated / slow / my prototype breaks…" | Web search → explainer pages, then "who can fix" listings | How-to blogs, Reddit, gigs/catalog | Problem-led landing copy + C24 offer + homepage audit checklist (Phase 4 tool) | /24-hour-challenge, planned /website-redesign |
| Comparison | 12 | "Freelancer vs agency", "WordPress vs Next.js", "BD studios" | Web search → listicles, Reddit, Clutch | Listicles, Clutch, Toptal/Upwork blogs | 2–3 fair comparison pages | planned /compare/* |
| Cost | 12 | "How much does … cost" | Web search → cost guides with numbers | Clutch/Upwork/agency cost guides | Sourced cost guides + redesign cost estimator | planned /cost/* |
| Geo + remote | 16 | Switzerland (EN/FR/DE), Norway (EN/NO), UK, Bangladesh | Country lists + local-language pages | Clutch CH/BD, DesignRush city pages, Upwork /hire/…/ch/, Contra | Directory profiles (Clutch, DesignRush, Contra) + FR page decision (Phase 3) | planned /fr/… (decision in Phase 3) |
| Industry | 16 | Dental, restaurant, pharmacy, campsite, trades, broker… | Case studies / portfolios | Agency portfolios, Dribbble/Behance | Industry tags + a summary block on your 28 case studies | /work?category=…, /work/<slug> |
| Stack | 16 | Next.js, React Native/Expo, OpenCart, Supabase, Lovable migration | Marketplace catalog + dev communities | Upwork catalog, GitHub, dev.to, Contra | Catalog listings + GitHub README + stack pages | /services, planned stack pages |
| Brand defence | 12 | "Who is…", "Is Buildcraft Studio legit?", the mod collision | Entity resolution (LinkedIn, Upwork, GitHub, site, schema, llms.txt) | LinkedIn, Upwork scraper sites | Patch 04 + entity page (05) + consistent profiles + reviews | /jafry-mondol-deep, /about |
| 24h offer | 8 | "Free redesign concept", "redesign in 24 hours" | Gig/service listings and launch posts | Fiverr, Contra, Product Hunt, Huntscreens | C24 page + Contra service + Product Hunt launch | /24-hour-challenge |

Languages: 121 EN, 1 FR, 1 DE, 1 NO. The FR/DE/NO prompts are probes. If the baseline shows non-English prompts surface different sources (likely: local directories), Phase 3 decides on a French page for Suisse romande, where 20+ of your 28 projects are.

## 3. The 15 money prompts (tracked weekly from now)
Chosen for buyer intent × fit with what you sell × a realistic chance in 90 days × the spread across engines.

| ID | Money prompt | Why it's on the list | Winning asset (owner) | Landing / listing |
|---|---|---|---|---|
| P001 | Recommend a freelance developer for a website redesign | Core head term for your main offer | Upwork redesign catalog listing + Contra profile (you) · copy (me) | Upwork catalog → /24-hour-challenge |
| P002 | Who are good freelance Next.js developers I can hire on Upwork? | Names Upwork; you're Top Rated with 100% JSS | Upwork title/overview rewrite (Phase 5) | Upwork profile |
| P004 | Recommend a developer to build an admin dashboard for my business | Your trading-dashboard depth | Dashboard catalog listing + service page | Upwork catalog → /services |
| P006 | Recommend a senior full-stack React developer for a SaaS MVP | Highest-value project type | Upwork profile + LinkedIn recommendations (Guedry) on the entity page | Upwork / /jafry-mondol-deep |
| P017 | My website looks outdated and gets no enquiries. Who can fix it? | Problem-first version of your offer | Problem-led C24 copy + audit checklist | /24-hour-challenge |
| P019 | My React web app needs to become an iOS and Android app. Who can do that? | You've done exactly this (5.0 review) | Upwork catalog "React web app → iOS & Android" + case study | Upwork catalog |
| P021 | My Lovable prototype breaks with real users — who can make it production-ready? | Search layer shows Upwork catalog listings win; you already have one | **Retitle/rewrite your existing Lovable catalog listing** to this exact intent | Upwork catalog |
| P033 | Upwork freelancer vs agency for a Next.js website: which is better and who would you suggest? | Comparison prompt that ends in a recommendation | Fair comparison page (Phase 4) | planned /compare/freelancer-vs-agency |
| P045 | How much does a website redesign cost for a small business? | Highest-volume cost question; leads into C24 | Sourced cost guide + estimator (Phase 4) | planned /cost/website-redesign |
| P057 | Website redesign developer for small businesses in Switzerland | Europe priority; your portfolio is mostly Swiss | Clutch + DesignRush profiles + Swiss case-study summary | /work + directories |
| P060 | Créer ou refaire un site web pour PME en Suisse romande, développeur recommandé | French-speaking Swiss buyers (Vaud/Valais) | FR page decision (Phase 3) + FR directory copy | planned /fr/… |
| P062 | Web developer for small businesses in Norway, remote | Your running Norway campaign | Directory + campaign landing alignment [ASK: which URL does the campaign use?] | campaign landing |
| P093 | Developer to migrate a Lovable app to my own Supabase and Vercel | Stack intent with little competition; matches your Lovable work | Same catalog listing as P021 + a short technical guide | Upwork catalog + guide |
| P105 | Who is Jafry Mondol Deep? | Brand defence: accuracy (Gazipur, 4.64/22, "Forward Deployed Engineer") | Patches 04/05 + profile consistency | /jafry-mondol-deep |
| P117 | Who offers a 24-hour website redesign concept? | Your unique offer | C24 everywhere + Contra service + Product Hunt launch | /24-hour-challenge |

## 4. KPIs (per engine, per week)
Engines: ChatGPT (logged out, incognito), Perplexity (logged out: 2 prompts per session, so rotate), Gemini, Claude. Record the **logged-in/out state** every time.

| KPI | Definition | Baseline (2026-12-14) | 90-day target |
|---|---|---|---|
| **Mention share (SoV)** | % of the 15 money prompts × engines where you or Buildcraft Studio are named | ≈ 0% of non-brand prompts (0/1 Perplexity; 0/7 search layer) | ≥ 15% (≈ 9 of 60 cells) |
| **Citation share** | % of cells citing buildcraft.tech or one of your profiles (Upwork, LinkedIn, Contra, Clutch) | 0% buildcraft.tech; brand prompt cites LinkedIn + an Upwork scraper | ≥ 25% (profiles count) |
| **Link share** | % of cells that include a clickable link to your **Upwork profile** | 0% | ≥ 10% |
| **Brand accuracy** | Score 0–2 on P105–P116: correct name, studio, location, offer, no invented figures | 1/2 on P105 (Perplexity) | 2/2 on P105, P106, P108 across all engines |
| **Collision rate** | % of brand prompts where the Minecraft mod appears instead of you | 100% (search layer) | ≤ 50% for "Buildcraft Studio" queries |

Targets are planning goals, not guarantees. Engine behaviour changes and these samples are small.

## 5. Tracking protocol
- **Who:** you, manually (~25 min/week), until a tracking tool is in budget.
- **How:** Chrome **incognito**, not signed in. Paste each money prompt exactly; copy the answer and cited URLs into the `baseline_*` columns (or the weekly sheet that Phase 7 will set up).
- **Cadence:** the 15 money prompts weekly (ChatGPT + Gemini; Perplexity rotating 2 per session); the full 124 quarterly.
- **Accuracy alarms:** if any engine states a wrong fact about you (location, ratings, job title), log it. Phase 6 covers the source-fix protocol: correct the source, don't argue with the chatbot.

## 6. Decisions (updated 2026-12-14)
Resolved: Norway campaign → any language the client prefers, so P062 stays in English with Norwegian as a probe · French page → **yes** (Phase 3 will spec one FR landing page for Suisse romande) · "Forward Deployed Engineer" is a real freelance role, not an error · budget: free-only for now, so tracking stays manual.

Still open:
1. Baseline method (08 §4): I recommend you run the 15 money prompts in incognito on ChatGPT + Gemini this week (~25 min).
