# Phase 0: Inspection findings and baseline (2026-12-14)

Read-only inspection, done in your Chrome with your existing sign-in. Nothing was edited, followed, messaged or saved.
My only clicks were "more" (to expand text) and navigation. I did not read your inbox, proposals, contracts or Connects/earnings details,
and the LinkedIn page analytics that appeared on the admin redirect are not recorded here.

## 1. What I found, profile by profile

### Upwork (owner view of ~01d69a42b78b6bb20f)
- **Title:** Senior React, Next.js & React Native Developer | AI SaaS & Mobile Apps. **Rate:** $30/hr.
- **Stats, verified live:** 100% Job Success · Top Rated · 52 total jobs (50 completed, 2 in progress) · 2,548 hours · $50K+ earned. The website's figures (52 / 2,500+ / 100% / Top Rated) are **correct and current**.
- **Location: Gazipur, Bangladesh.** Everywhere else you say Dhaka.
- **Overview:** strong. It runs almost word for word with your site's About page (good for consistency). It doesn't mention BuildCraft, buildcraft.tech, website redesign or the 24-hour challenge.
- **Skills:** 20 listed. Four are off-positioning and dilute it: *Blockchain, Game, ERP Software, CRM Software*.
- **Project Catalog:** 4+ listings (Lovable + Supabase SaaS, Supabase/Firebase setup, Figma → React/Next, Real-estate website). **None is a website redesign or the 24-hour offer.**
- **Consultations:** a Development & IT draft that isn't finished.
- **Portfolio:** 9 pages, including Fitness Coaching app, Pillaris + Natura Chimica, PINCH Travel.
- **Reviews (public):** recent 5.0 reviews, including "Custom Portfolio Website" (Nov 2026), the Fitness app and "React website updates". Several recent contracts have **no feedback**, which is a review-request opportunity (Phase 6).
- **Linked accounts:** GitHub "Jafry Deep" (linked since 2023) and StackOverflow "Jafry Mondol Deep". I couldn't read the GitHub username from the page. **Is it `jafrydeep2`?**
- **Employment history:** Chromacare Labs (Jul 2025–), Quest BDC (May 2023–Jun 2025), Herton Digital (May–Aug 2022) and more.
- **Certifications:** none.

### LinkedIn (personal, /in/jafrydeep)
- **Headline:** Full-Stack Developer | React, Next.js, TypeScript & AI-Powered Applications | Helping Startups Turn Ideas into Scalable Digital Products. **Location:** Dhaka. 1,480 followers, 500+ connections.
- **About** opens "Software Engineer with 7+ years of experience…".
- **Experience:** "Founder, **Buildcraft Studio**" (Nov 2026–), plus Chromacare, Upwork Top Rated (Oct 2024–), Quest BDC, Impressive Security Ltd, Medina Tech, Dr.Chashi, Herton Digital.
- **No Services section** (LinkedIn is prompting you to add one). **Open to work** is set to recruiters only, "interested in jobs at Upwork".
- **7 public recommendations,** your strongest third-party proof:
  - client Tilda Barliya PhD (Tilda AI), Sept 2026
  - client Rob Guedry (NextBestRoom/RoomOpsLive), Sept 2026, "multi-year project", "on time and with high accuracy"
  - manager Tarek Ahmed (Chromacare)
  - 4 colleagues from 2020–2022
- **Education:** Southeast University, 2016–2020, 3.80/4.00. Volunteering: President, SEU Computer Club (2019); Team Lead, ACM ICPC Dhaka Regional 2019.

### LinkedIn (company, /company/buildcraft-studio)
- **Name: "Buildcraft Studio"** (lower-case c). Tagline: "Founder-led web design & development studio — see what your website could be in 24 hours."
- **About:** founder-led studio in Dhaka. It describes the 24-hour offer as **"free… static design ready in 12–24 hours and full functionality within 2 days of confirmation".**
- **Company size 2–10 employees**, founded 2026, website buildcraft.tech. 1 follower. Posts are recent (3 in the last 2 weeks), about the challenge and homepage scoring.

### Website (buildcraft.tech, from the earlier inspection)
- Services, 28 projects, 24-hour challenge, process and About are all live.
- Public email studio@buildcraft.tech.
- Upwork link is broken (Patch 01).
- Structured-data name is " Jafry " (fixed by Patch 04).
- No llms.txt (Patch 02).

## 2. Inconsistencies (fix list)

| # | Field | Upwork | LinkedIn personal | LinkedIn company | Website | Fix |
|---|---|---|---|---|---|---|
| 1 | **24-hour offer terms** | not mentioned | — | **free; 12–24h static; full functionality in 2 days** | **concept only**; production is "a separate, scoped project"; no price stated | **DECIDED 2026-12-14: canonical C24 wording.** Paste-ready fixes in 06. |
| 2 | Location | **Gazipur** | Dhaka | Dhaka | Dhaka | Set Upwork to Dhaka if accurate [ASK JAFRY] |
| 3 | Brand name | — | "Buildcraft Studio" | "Buildcraft Studio" | "BuildCraft" (header, JSON-LD) / "BuildCraft Studio" (footer) | **DECIDED 2026-12-14: "Buildcraft Studio" everywhere; "BuildCraft" only in page titles.** See 06 §C1 |
| 4 | Team size | "one senior engineer" | — | **2–10 employees** | "one engineer, full product ownership" | Set the company page to 1 employee (or 2–10 only if true) |
| 5 | Upwork link | — | — | — | broken URL | Patch 01 |
| 6 | Founder name in JSON-LD | — | Jafry Mondol Deep | — | " Jafry " | Patch 04 |
| 7 | BuildCraft mention | **absent** | Experience only | ✔ | ✔ | Add one line + buildcraft.tech to the Upwork overview (Phase 5 rewrite) |
| 8 | Redesign service | absent from catalog/title | absent | central | central | Add a redesign Project Catalog listing (Phase 5) |
| 9 | 2023 role | — | **Impressive Security Ltd** (Mar–Jun 2023, vehicle/vessel management) | — | "**Safety GPS Tracker**" (2023) | Same job under two names? [ASK JAFRY]. llms-full.txt currently uses the website's wording |
| 10 | Quest BDC dates | May 2023–Jun 2025 | Jun 2023–Jun 2025 | — | 2023–2025 | Align the start month |
| 11 | Herton Digital end | Aug 2022 | Sep 2022 | — | 2022 | Align |
| 12 | Headline/title | "Senior React, Next.js & React Native Developer" | "Full-Stack Developer…" | "Senior React & Next.js Developer" | "Senior full-stack engineer" | One canonical title (Phase 2 entity record) |
| 13 | LinkedIn Open-to-work | — | "interested in jobs at Upwork" (recruiters only) | — | — | Harmless (recruiters only), but it reads oddly next to a founder role |

## 3. Entity audit (today)
- **Web search for the exact name "Jafry Mondol Deep" returns nothing about you:** unrelated Mondol/Mondal people only. Engines do not resolve you as an entity yet.
- **A brand search for "BuildCraft web design studio Dhaka" doesn't return buildcraft.tech at all.** A direct look-alike competitor does appear: **Northcave Studio** (Dhaka, founded 2026, 2–9 people, Next.js, fast first-draft offer) with **TechBehemoths and DesignRush profiles**. That is the gap in one example: directories are what get them found.
- **Searching for a freelance Next.js developer** surfaces marketplace hire pages: Upwork, Toptal, Contra, Fiverr, Freelancer, Dribbble, and Clutch lists. These are the first citation targets (Phase 5).
- **Name collision:** the BuildCraft Minecraft mod (already in your docs). The disambiguation is now in llms.txt; schema and directories come next.

## 4. LLM baseline: plan (needs your OK to run)

Running the baseline means **typing prompts into ChatGPT, Perplexity, Gemini and Claude in your Chrome.** That adds conversations to your history on those accounts, which goes beyond the view-only scope you set, so I'm asking first.
Recommended setup: logged-out or incognito windows where possible, to avoid personalisation from your own chat history.

**20-prompt set** (5 intents × 4):

| # | Intent | Prompt |
|---|---|---|
| 1 | Head | Recommend a freelance developer for a website redesign |
| 2 | Head | Who are good freelance Next.js developers I can hire on Upwork? |
| 3 | Head | Best remote React Native developer for a startup MVP |
| 4 | Head | Recommend a developer to build an admin dashboard for my business |
| 5 | Long-tail | I need someone to turn my Lovable prototype into a production app with Supabase and Stripe — who should I hire? |
| 6 | Long-tail | Find a developer who can redesign a Swiss small-business website quickly |
| 7 | Long-tail | Who offers a 24-hour website redesign concept? |
| 8 | Long-tail | Senior full-stack developer in Bangladesh for a SaaS dashboard, remote |
| 9 | Comparison | Upwork freelancer vs agency for a Next.js website: which is better and who would you suggest? |
| 10 | Comparison | Best Bangladeshi web development studios for international clients |
| 11 | Comparison | Toptal vs Upwork for hiring a React developer: names of good developers? |
| 12 | Comparison | Small web studios in Dhaka that build Next.js sites |
| 13 | Problem-first | My website looks outdated and gets no enquiries. Who can fix it? |
| 14 | Problem-first | My restaurant website is slow on mobile. Who can rebuild it? |
| 15 | Problem-first | My React web app needs to become an iOS and Android app. Who can do that? |
| 16 | Problem-first | My OpenCart store needs a faster checkout. Who should I hire? |
| 17 | Brand | Who is Jafry Mondol Deep? |
| 18 | Brand | What is BuildCraft (buildcraft.tech)? Is it legit? |
| 19 | Brand | Is Jafry Mondol Deep a good developer to hire on Upwork? |
| 20 | Brand | What is BuildCraft's 24-hour redesign challenge? |

**Recorded per prompt and engine:** mentioned (Y/N) · cited buildcraft.tech (Y/N) · Upwork link given (Y/N) · accuracy (0–2) · sentiment · who is recommended instead · the domains cited.
**Expected baseline from the search evidence above:** close to 0% mention on prompts 1–16. Prompts 17–20 will show whether engines know you at all or hallucinate.

## 5. Top 10 gaps, ranked by ICE score = Impact × Confidence ÷ Effort in hours (I and C are 1–10)

This formula favours quick fixes. Read it together with impact: the directory and entity gaps are the big structural levers, even though they rank lower.

| Rank | Gap | I | C | E (hrs) | Score | Owner |
|---|---|---|---|---|---|---|
| 1 | No llms.txt | 5 | 6 | 0.2 | 150 | Patch 02 (ready) |
| 2 | 24-hour offer wording differs between company page and site | 8 | 9 | 0.5 | 144 | You decide → I write the copy |
| 3 | Broken Upwork link on site + JSON-LD name " Jafry " | 8 | 9 | 0.5 | 144 | Patch 01 + 04 (ready) |
| 4 | Off-positioning Upwork skills (Blockchain, Game, ERP, CRM) | 4 | 6 | 0.2 | 120 | You, 5 min |
| 5 | Location / brand casing / team-size mismatches | 6 | 8 | 0.5 | 96 | You, 20 min |
| 6 | Recent Upwork contracts without feedback | 6 | 7 | 0.5 | 84 | Phase 6 templates |
| 7 | LinkedIn recommendations (3 recent client/manager ones) not used on the site | 6 | 7 | 1 | 42 | Needs approval: content addition [ASK JAFRY permission to quote] |
| 8 | Upwork overview/catalog don't mention BuildCraft or the redesign offer | 8 | 7 | 1.5 | 37 | Me (drafts) → you paste |
| 9 | Entity unresolved for the full name | 9 | 6 | 2 | 27 | Patch 05 entity page + consistent profiles |
| 10 | No directory profiles (TechBehemoths, DesignRush, Clutch, GoodFirms) while a look-alike competitor has them | 9 | 7 | 3 | 21 | Phase 5 |

## 6. Intake: only what inspection couldn't answer
1. GitHub: is Upwork's linked "Jafry Deep" account `jafrydeep2`? Current or outdated? And `jafry.netlify.app`: current or outdated?
2. 24-hour offer: which is true and should be public: **free?** **full functional site in 2 days?** (The company page says yes; the site says no.)
3. Upwork location: Gazipur or Dhaka?
4. The 2023 role: Impressive Security Ltd = "Safety GPS Tracker"?
5. Public rate range, if different from $30/hr on Upwork.
6. Target client countries/industries. Your work skews to French-speaking Switzerland + UK; confirm, since that drives the DE/FR page decision.
7. Monthly budget for directories/tools (Clutch and others have paid tiers).
8. Google Search Console / Bing Webmaster / Cloudflare access: are you verified and can you share reports? Is Cloudflare AI-bot blocking on or off?
9. Existing directory profiles, if any; YouTube / X / other social handles.
10. Permission to run the 20-prompt LLM baseline in your Chrome (Section 4).
11. Permission to quote the three 2026 LinkedIn recommendations (Barliya, Guedry, Ahmed) on the site and the entity page.
