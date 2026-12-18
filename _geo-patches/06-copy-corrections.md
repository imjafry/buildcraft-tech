# 06 — Paste-ready copy corrections (you edit; I change nothing)

Canonical 24-hour wording, to be used everywhere word for word (call it **C24**):

> Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.

Short form, for places with a character limit (it keeps every condition):
> Free 24-hour homepage redesign concept (private preview, after your request is accepted and the brief is complete). Full functional site with database in 2 days after contract confirmation — separate paid project.

---

## A. Every place the current wording differs from C24

| # | Where | Current | Problem | Replace with |
|---|---|---|---|---|
| A1 | **LinkedIn company → About → Overview** | "…free, as a private preview, with the static design ready in 12–24 hours and full functionality within 2 days of confirmation." | Adds "12–24 hours static design" (not in C24); "full functionality" doesn't say *with database* or *separate paid project* | See **B1** |
| A2 | **Site → Admin → Content → 24-hour challenge → Introduction** | "Send us your current website and what you want it to achieve. Once your request is accepted and the brief is complete, we design a redesigned concept within 24 hours and share it with you as a private preview." | No "free"; no 2-day build | See **B2** |
| A3 | **Site → same → Headline** | "Your website, redesigned in 24 hours." | Reads as if the whole site is redesigned in 24h; C24 says *homepage concept* | See **B2** |
| A4 | **Site → same → "Why points" #3 "A clear next step"** | "If you like the direction, the concept becomes the starting point for a scoped production project." | No 2-day build, no "paid" | See **B2** |
| A5 | **Site → same → Not included** (tags) | "Moving your content…", "Integrations, payments or backend changes", "Hosting, domains or going live", "Pages beyond the agreed concept" | Correct for the free concept, but the reader isn't told these are in the paid 2-day build | See **B2** |
| A6 | **Site → Admin → FAQs (scope: challenge) → "Is the concept a finished website?"** | "No. It is a design and front-end concept… is a separate project." | Missing the 2-day build | See **B3** |
| A7 | **Site → FAQs → missing** | — | No "Is it free?" and no "What happens after the concept?" | Add **B3** new FAQs |
| A8 | **Site → Admin → Content → Home → Challenge teaser title/text** | "See what your website could be in 24 hours." / "Send your current site and goals. Once your request is accepted, we design a redesigned concept within 24 hours and share a private preview." | No "free" | See **B4** |
| A9 | **Site → challenge page "Scope" note — hard-coded in `src/components/site/challenge.tsx` lines 948–950, not in Admin** | "…It is not a complete production migration — that becomes a separate, scoped project if you want to go ahead." | Contradicts C24's 2-day build | **Optional patch `06-challenge-scope-note.patch`** (changes an existing file, so only with your OK) or edit it yourself. Text in **B5** |
| A10 | **Upwork → Overview** | No mention of the challenge or Buildcraft Studio | Missing | **B6** (full rewrite in Phase 5) |
| A11 | **LinkedIn company → post "Your website might be costing you opportunities" (2 weeks ago)** | "…a fresh homepage redesign concept within 24 hours…" | Not wrong, just incomplete (no "free", no 2-day build) | Optional: no edit needed. Use C24 in future posts |
| A12 | **llms.txt / llms-full.txt** | — | — | ✔ Already C24 (Patch 02) |
| A13 | **Structured data (challenge page `Service`)** | description = the Admin intro | Updates itself when A2 changes | Phase 2: add `Offer` price 0 for the concept |

---

## B. Paste-ready text

### B1 — LinkedIn company page (Edit page → Overview)
**Page name:** keep `Buildcraft Studio` exactly as it is (canonical, decided 2026-12-14).

**Tagline (≤120 chars):**
```
Founder-led web design & development studio. Free 24-hour homepage redesign concept.
```
**Overview:**
```
Buildcraft Studio is a founder-led digital product engineering studio based in Dhaka, Bangladesh, working with clients worldwide. We design and build websites, web applications, dashboards and e-commerce stores using React, Next.js and modern web stacks.

Start with our signature offer, the Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.

Founded and led by Jafry Mondol Deep, senior full-stack engineer with 7+ years of experience working with international clients. Top Rated on Upwork with a 100% Job Success score.

https://buildcraft.tech/24-hour-challenge
```
**Company size:** see §C3 (accurate today: `0–1 employees`).
**Headquarters:** Dhaka (already correct).

### B2 — Admin → Content → 24-hour challenge
| Field | Paste |
|---|---|
| Headline | `Your homepage, redesigned in 24 hours. Free.` |
| Introduction | `Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.` |
| Button label | *(leave: "Start your 24-hour challenge")* |
| Timing conditions | *(leave: it already matches C24)* |
| Why points → #3 title | `A clear next step` *(unchanged)* |
| Why points → #3 text | `If you like the concept, the complete functional website with database is built in 2 days after contract confirmation, as a separate paid project.` |
| Not included (tags) | *(leave the four tags)*. They describe the free concept correctly. B5 adds the "these are part of the paid build" line next to them. |
| Closing heading / text | *(leave)* |

### B3 — Admin → FAQs (scope: challenge)
**Edit "Is the concept a finished website?" → answer:**
```
No. The free concept is a redesigned homepage you can review as a private preview. If you like it, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project — that is where content, integrations and hosting are handled.
```
**Add "Is the 24-hour challenge free?"**
```
Yes. The redesigned homepage concept is free and comes as a private preview within 24 hours after your request is accepted and the brief is complete. Only the complete functional website, built in 2 days after contract confirmation, is a paid project.
```
**Add "What happens after I receive the concept?"**
```
You review the private preview and decide. If you want to go ahead, we confirm a contract, and the complete functional website with database is built in 2 days after contract confirmation, as a separate paid project. If not, there is no obligation.
```
*(The "no obligation" sentence follows from "free". Delete it if you don't want to say it.)*

### B4 — Admin → Content → Home
| Field | Paste |
|---|---|
| Challenge teaser title | `See what your website could be in 24 hours — free.` |
| Challenge teaser text | `Send your current site and goals. Once your request is accepted and the brief is complete, you get a free redesigned homepage concept as a private preview within 24 hours. Like it? The full functional website with database is built in 2 days after contract confirmation, as a separate paid project.` |

### B5 — Challenge page "Scope" note (hard-coded)
Replacement for lines 948–950 of `src/components/site/challenge.tsx`:
```
The free concept is a redesigned homepage you can see and click through. If you like it, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project — the items below are part of that build.
```
`06-challenge-scope-note.patch` contains exactly this (3 lines replaced, no markup changed). Apply it only if you approve; otherwise paste it yourself.

### B6 — Upwork overview, interim line (the full rewrite comes in Phase 5)
Add after your second paragraph:
```
I also run Buildcraft Studio (buildcraft.tech), a founder-led studio. Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.
```
Note: Upwork's terms restrict taking clients off-platform for work found on Upwork. Mentioning your studio and website on your profile is common. But don't invite Upwork clients to pay outside Upwork. Keep that line informational.

---

## C. Other mismatches

### C1 — Studio name → "Buildcraft Studio" (decided 2026-12-14)
Rule: **"Buildcraft Studio"** (lowercase c) in descriptions, structured data, profiles and directories. The short form "BuildCraft" is allowed **only in page titles**. The Minecraft mod's name "BuildCraft" is mentioned only in the disambiguation line.

| Where | Current | Action |
|---|---|---|
| LinkedIn company page name | Buildcraft Studio | ✔ keep |
| LinkedIn personal → Experience → Founder | Buildcraft Studio | ✔ keep |
| Website footer "© 2026 BuildCraft Studio · Jafry" | from **Admin → Content → Studio & contact → Studio name** = "BuildCraft Studio" | **Your action:** set Studio name to `Buildcraft Studio` (a visible change of one letter in the footer; see 01) |
| Structured data (Organization, WebSite) | "BuildCraft" | ✔ Patch 04: name `Buildcraft Studio`, with "BuildCraft" and "BuildCraft Studio" as `alternateName`s so every spelling resolves to the same entity |
| `og:site_name`, `provider` / `creator` names in the Services and case-study JSON-LD | "BuildCraft" | Optional **04b patch** (3 existing files, 1 string each, no visible change) — apply only if you approve |
| Page titles ("… — BuildCraft") | BuildCraft | ✔ keep (short form allowed in titles) |
| llms.txt / llms-full.txt | — | ✔ Patch 02 uses "Buildcraft Studio" |
| Site header wordmark / logo image | graphic | Not touched (design asset) |
| Upwork overview | no mention yet | B6 line uses "Buildcraft Studio" |
| Directory profiles (Phase 5) | — | "Buildcraft Studio" |

### C2 — Location: **Dhaka** (confirmed 2026-12-14)
| Where | Current | Action |
|---|---|---|
| Upwork | Gazipur, Bangladesh | **Your action:** Upwork → Settings → Contact info → Location → Dhaka. Upwork may ask you to verify the address or ID; follow its prompts. Perplexity currently quotes "Gazipur" from Upwork, so this fixes a live inaccuracy |
| Website, LinkedIn ×2, llms.txt, structured data | Dhaka | ✔ |

### C3 — Company size: **2–10** (your decision, 2026-12-14)
LinkedIn company page: keep `2–10 employees`. Text I write doesn't state a headcount. Note: the website still says "One engineer / full product ownership" (home) and "There are no account managers" (About). Update those in Admin if you want them to match.

### C4 — 2023 role: **Impressive Security Ltd.** (decided 2026-12-14)
```
2023 — Front-end engineer, Impressive Security Ltd.: vehicle- and vessel-tracking dashboards with React, Redux and Traccar.
```
| Where | Action |
|---|---|
| Website /about → Career (Admin → Content → About page → the "Safety GPS Tracker" entry) | **Your action:** company → `Impressive Security Ltd.`; description as above |
| LinkedIn | ✔ already Impressive Security Ltd. |
| llms-full.txt, entity page | ✔ updated |

### C4b — "Forward Deployed Engineer": **keep** (a real freelance role for an individual client)
Added to llms-full.txt and the entity page career list as "Freelance — Forward Deployed Engineer for an individual client" (no dates, since none were given). Optionally add it to LinkedIn Experience so engines see it from your own profile.

### C5 — Date alignment (pick the true month, then match everywhere)
| Role | Upwork | LinkedIn | Site |
|---|---|---|---|
| Quest BDC | May 2023 – Jun 2025 | **Jun** 2023 – Jun 2025 | 2023–2025 |
| Herton Digital | May – **Aug** 2022 | May – **Sep** 2022 | 2022 |
