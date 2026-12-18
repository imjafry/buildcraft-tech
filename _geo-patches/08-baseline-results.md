# 08 — LLM baseline (partial), 2026-12-14 ~02:15–02:25 Asia/Dhaka

## What was run, and how
| Engine | Logged in? | Where it ran | Prompts completed | Why it stopped |
|---|---|---|---|---|
| **Perplexity** | **Logged out** (fresh profile, optional cookies declined) | A separate automated browser on your Mac | **2 valid** (#17, #1) + 3 blocked | Logged-out Perplexity answers ~2 questions, then shows "Sign up and repeat your request". I did **not** clear cookies to get around that limit |
| **ChatGPT** | — | — | 0 | Stopped at your request (the automated browser opened a Chrome window). It's closed and won't be reopened |
| **Gemini** | — | — | 0 | Not attempted (normally needs a Google sign-in) |
| **Claude (claude.ai)** | — | — | 0 | Needs a sign-in |
| **Search layer** (the web results answer engines retrieve from) | n/a | My own web search, in my cloud workspace (not your computer) | 8 prompts | Used to map **who gets cited**, not to measure LLM answers |

**Bottom line:** the per-engine LLM baseline is still **incomplete**. Section 4 has three options for finishing it within your rules.

## 1. Engine results

### Perplexity (logged out) — #17 "Who is Jafry Mondol Deep?"
- **Mentioned:** yes (it's a brand prompt) · **BuildCraft / buildcraft.tech:** **not mentioned, not cited** · **Upwork link given:** no (the visible citation chips were linkedin and an Upwork-stats scraper site, "upworkmrr") · 10 sources.
- **What it said** (paraphrased): a Bangladesh-based software engineer and freelancer, 7+ years, React / Next.js / React Native / AI-assisted development; at Chromacare since July 2025; **Top Rated on Upwork, Gazipur**, 100% job success; **"4.64 rating across 22 reviews"**; also described as a **"React Native Developer and Forward Deployed Engineer"**; GitHub **"jafrydeep2"**.
- **Accuracy: 1 of 2.**
  - Correct: experience, stack, Chromacare, Top Rated, 100% JSS.
  - Wrong or unverified: "4.64 / 22 reviews" (a third-party scraper's figure, not shown on your profile; ask yourself whether it's current); "Forward Deployed Engineer" (I didn't see this on your Upwork or LinkedIn. **Does it appear anywhere you know of?**); "Gazipur" (the location mismatch, already flagged).
  - **Missing:** BuildCraft, buildcraft.tech, the 24-hour offer, the 28 projects.
- **Sentiment:** neutral-positive.
- **What it tells us:** Perplexity already resolves you as a person, from **LinkedIn + Upwork + GitHub `jafrydeep2`**. It treats `jafrydeep2` as yours, which also bears on your pending GitHub confirmation. It doesn't link you to BuildCraft at all.

### Perplexity (logged out) — #1 "Recommend a freelance developer for a website redesign"
- **Mentioned:** no · BuildCraft: no · Upwork link to you: no.
- **Recommended instead:** **nobody by name.** It declined to name anyone and pointed to **Upwork and Freelancer.com** (Upwork's web-developer hiring guide, Freelancer.com's hiring steps) plus one 2024 Freelancer.com bid as an example.
- **What it tells us:** for head terms, Perplexity sends buyers to **marketplaces**, not to individuals. Your route into those answers is **your marketplace listings** (Upwork Project Catalog / hire pages) and directories, not your own site.

### Perplexity #2, #4, #5: blocked ("Sign up and repeat your request"). #3: navigation aborted. Not counted.

## 2. Search layer: who wins the citation for these intents
| Prompt intent | Domains that dominate | You present? | Implication |
|---|---|---|---|
| Brand: "BuildCraft buildcraft.tech Jafry" | **Minecraft mod**: CurseForge, Modrinth, SourceForge, GitHub forks, FTB wikis | **No.** The mod owns the brand query entirely, even with "buildcraft.tech" and "Jafry" in it | Entity disambiguation is P0: Patch 04 + entity page + "Jafry Mondol Deep · BuildCraft" paired everywhere. Never use "BuildCraft" alone in titles |
| "Free 24 hour website redesign concept" | **Fiverr gigs**, **Contra services**, Product Hunt ("One Day Design"), Huntscreens (FreeWebsite247), 99designs, Dribbble | No | Your signature offer has direct competitors on **Contra / Fiverr / Product Hunt**. A Contra service listing + Product Hunt launch are realistic targets |
| "Lovable prototype → production, Supabase, Stripe, hire" | **Upwork Project Catalog** listings (several, Top Rated), Fiverr gigs, Contra services | **No.** You have a Lovable + Supabase catalog listing, but it doesn't surface | **Highest-leverage marketplace fix:** retitle/rewrite your Lovable catalog listing to match this exact intent |
| "Best web development studios Bangladesh international" | **Clutch** (BD lists, many pages) | No | Clutch profile = entry ticket for "Bangladesh studio" prompts |
| "Website redesign developer Switzerland small business" | **Clutch CH**, Upwork `/hire/…/ch/` pages, DesignRush Zürich, Contra (Swiss freelancers), WPML contractors | No | Europe priority: Clutch + DesignRush + Contra, plus Upwork profile copy mentioning Swiss clients and French |
| "Hire React Native dev, convert React web app to iOS/Android" | **Upwork hire pages**, Toptal, Fiverr, Contra | No (despite having done exactly this, with a 5.0 review) | Upwork catalog listing for "React web app → iOS & Android" |
| "Hire freelance Next.js developer" (Phase 0) | Upwork hire pages, Toptal, Contra, Fiverr, Freelancer, Dribbble | No | Same marketplaces |
| "BuildCraft web design studio Dhaka" (Phase 0) | Clutch Dhaka lists, **Northcave Studio** (TechBehemoths, DesignRush), Blackform Digital (Financial Express article) | No | Directories + one press mention put look-alike studios ahead of you |

## 3. Baseline scorecard (what we can say honestly)
| Metric | Perplexity (logged out) | ChatGPT | Gemini | Claude | Search layer |
|---|---|---|---|---|---|
| Brand prompt: resolves you | ✔ (person yes, BuildCraft no) | not run | not run | not run | ✘ (Minecraft mod) |
| Non-brand mention rate | 0 / 1 | not run | not run | not run | 0 / 7 |
| buildcraft.tech cited | 0 / 2 | — | — | — | 0 / 8 |
| Upwork link to you | 0 / 2 | — | — | — | 0 / 8 |
| Accuracy (brand) | 1 / 2 | — | — | — | — |

## 4. Finishing the baseline within your rules (choose one)
1. **You run it manually** in a Chrome **incognito window** (not signed in to anything): about 40 minutes for 20 prompts × ChatGPT + Gemini. Perplexity and Claude cap or require sign-in when logged out. I've prepared the tracking columns in `phase1-prompts.csv` (`baseline_*`); you paste the answer and I score it.
2. **Claude app's built-in browser** (a pane inside the Claude desktop app, *not Chrome*, with its own separate sign-ins). It would still hit the same logged-out limits on Perplexity/Claude and probably Gemini. ChatGPT logged out is the most likely to work. Only with your OK.
3. **A prompt-tracking tool** (Phase 7 compares the options). These run the prompts from clean servers and give consistent weekly numbers, but they cost money. Your budget field is still open.

**My recommendation:** option 1 for the **15 money prompts** only (Phase 1), on ChatGPT logged out (incognito) plus Gemini if it allows it. Re-run monthly. Add option 3 later if the budget allows.
