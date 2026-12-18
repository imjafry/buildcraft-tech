# GEO patches — change log

Untracked folder. **Nothing here is applied to your code. Nothing is committed, pushed or deployed.**
Every patch is verified in a throwaway copy (cloud workspace, packages installed fresh from `bun.lock`, no `.env`, no `.git`), never in your project.
`.scratch/source-snapshot.tar.gz` (the source snapshot for those builds) **was deleted on 2026-12-14** at your request. Nothing else was deleted.

## Status

| # | File | Status | Changes | Verified |
|---|---|---|---|---|
| 00 | `00-PHASE0-inspection-and-baseline.md` | Report | — | — |
| 01 | `01-admin-settings-fixes.md` | ✅ **Done in Admin 2026-12-14 ~03:00** (by me, in the Claude browser pane, signed in by you) | Upwork URL + Studio name `Buildcraft Studio` | ✔ live |
| 02 | `02-llms-txt/02-llms-txt.patch` | **Approved, ready** | 2 new files, +156 / −0 | ✔ |
| 03 | `03-robots-ai-crawlers.patch` | **Approved, ready** | `public/robots.txt` +23 / −0 (existing 5 lines kept) | ✔ |
| 04 | `04-seo-jsonld.patch` | **Approved, ready** | `src/lib/seo.ts` +44 / −8 (8 lines replaced) | ✔ |
| 04b | `04b-brand-name-other-files.patch` | **Approved, ready** (3 existing files, 1 string each) | `og:site_name` + `provider`/`creator` name → "Buildcraft Studio"; nothing visible | ✔ |
| 05 | `05-entity-home.patch` (+ `05-entity-home-SPEC.md`) | **Approved, ready.** Apply **after 02 and 04** | new `src/routes/jafry-mondol-deep.tsx` (+305); `about.tsx` +7/−1; `seo.ts` +1; llms +1/+1; `routeTree.gen.ts` +21 (generated) | ✔ |
| 06 | `06-copy-corrections.md` | Admin parts ✅ **done 2026-12-14** (home teaser, challenge headline/intro/why #3, FAQ edit + 2 new FAQs, About career: Impressive Security Ltd. + current role company "Buildcraft Studio"). **Still yours:** LinkedIn company About/tagline, Upwork overview line + location → Dhaka | ✔ live |
| 06b | `06-challenge-scope-note.patch` | **Approved, ready** | `challenge.tsx` 3 lines replaced, text only | ✔ |
| 09 | `09-defaults-upwork-url.patch` | **Approved, ready** | `src/data/defaults.ts` 1 line: fallback Upwork link → `~01d69a42b78b6bb20f` | ✔ tests 131, tsc 3 (no new) |
| 07 | `07-testimonials-from-linkedin.md` | Plan + permission messages | — | — |
| 08 | `08-baseline-results.md` | LLM baseline (logged-out) | — | — |
| P1 | `PHASE1-query-universe.md` + `phase1-prompts.csv` | Phase 1 | — | — |

### Verification (all of 02 + 03 + 04 applied together, and each patch alone)
| Check | Baseline (unmodified) | With patches | Result |
|---|---|---|---|
| `bun run build` | pass | pass | ✔ |
| `tsc --noEmit` | 3 errors that were already there (`challenge.tsx`) | the same 3 | ✔ no new |
| `bun run lint` | 246 problems that were already there | 246 | ✔ no new |
| `bun run test` | 131 passed / 9 skipped | 131 / 9 | ✔ |
| Routes `/ /about /services /24-hour-challenge /work /process /contact /privacy /sitemap.xml /admin /admin/login` | 200 | 200 | ✔ |
| `/llms.txt`, `/llms-full.txt` | 404 | 200 `text/plain` | ✔ |
| robots: GPTBot, OAI-SearchBot, ClaudeBot, Claude-SearchBot, PerplexityBot, Google-Extended, CCBot, Googlebot, bingbot → `/` allowed, `/admin*` blocked; Bytespider → all blocked; sitemap line kept | — | parsed with Protego (a standards-compliant robots.txt parser) | ✔ |
| JSON-LD on `/` and `/about` | name " Jafry ", broken Upwork URL, studio "BuildCraft" | Person "Jafry Mondol Deep"; Organization + WebSite "Buildcraft Studio" (alternateName "BuildCraft", "BuildCraft Studio"); canonical Upwork; LinkedIn company added; GitHub + portfolio included (confirmed); address Dhaka | ✔ |
| 04b | `og:site_name` "BuildCraft" | "Buildcraft Studio" on every page; build/tsc/lint/tests unchanged | ✔ |
| 05 | — | `/jafry-mondol-deep` 200; JSON-LD ProfilePage + Person + FAQPage (8 Q&As) + BreadcrumbList; canonical self; in sitemap; /about links to it; **no element overflows at 320/375/768/1440px**; 0 console errors; screenshots in `screenshots/` | ✔ |
| 06b | — | build ✔, lint 246, Prettier ✔ on the file, new text renders in the SSR HTML | ✔ |
| `git apply --check` against your `redesign/premium-studio` | — | each patch applies cleanly | ✔ |

## Apply (from the project root, when you're ready)
```sh
# 1. Work on a separate branch (recommended)
git switch -c geo/llm-visibility

# 2. Apply in this order (05 needs 02 and 04 first). Each line dry-runs, then applies.
for p in 02-llms-txt/02-llms-txt.patch 03-robots-ai-crawlers.patch 04-seo-jsonld.patch \
         04b-brand-name-other-files.patch 05-entity-home.patch 06-challenge-scope-note.patch \
         09-defaults-upwork-url.patch; do
  git apply --check "_geo-patches/$p" && git apply "_geo-patches/$p" && echo "applied $p" || { echo "STOPPED at $p"; break; }
done

# 3. Verify locally
bun run build && bun run test
bun run dev   # open /jafry-mondol-deep, /about (new "Quick facts" row), /24-hour-challenge on a phone width
git status --short
# expect new: public/llms.txt, public/llms-full.txt, src/routes/jafry-mondol-deep.tsx
# expect modified: public/robots.txt, src/lib/seo.ts, src/components/site/about.tsx,
#   src/components/site/challenge.tsx, src/routes/__root.tsx, src/routes/services.tsx,
#   src/routes/work.$slug.tsx, src/routeTree.gen.ts
```
`src/routeTree.gen.ts` is generated. If your local dev server already regenerated it, `git apply` of 05 may say it doesn't apply there. In that case apply 05 with `git apply --exclude=src/routeTree.gen.ts _geo-patches/05-entity-home.patch` and let `bun run dev`/`build` regenerate it.

## Rollback
| Patch | Before commit | After commit |
|---|---|---|
| 02 | `git apply -R _geo-patches/02-llms-txt/02-llms-txt.patch` (or `rm public/llms.txt public/llms-full.txt`) | `git revert <commit>` |
| 03 | `git apply -R _geo-patches/03-robots-ai-crawlers.patch` (or `git checkout -- public/robots.txt`) | `git revert <commit>` |
| 04 | `git apply -R _geo-patches/04-seo-jsonld.patch` (or `git checkout -- src/lib/seo.ts`) | `git revert <commit>` |
| 05 | `git apply -R _geo-patches/05-entity-home.patch` (or delete `src/routes/jafry-mondol-deep.tsx` and `git checkout -- src/components/site/about.tsx src/lib/seo.ts src/routeTree.gen.ts public/llms.txt public/llms-full.txt`). Roll back 05 **before** 04 or 02 | `git revert <commit>` |
| 09 | `git apply -R _geo-patches/09-defaults-upwork-url.patch` (or `git checkout -- src/data/defaults.ts`) | `git revert <commit>` |
| 04b | `git apply -R _geo-patches/04b-brand-name-other-files.patch` (or `git checkout -- src/routes/__root.tsx src/routes/services.tsx 'src/routes/work.$slug.tsx'`) | `git revert <commit>` |
| 06b | `git apply -R _geo-patches/06-challenge-scope-note.patch` (or `git checkout -- src/components/site/challenge.tsx`) | `git revert <commit>` |
| 01 | Admin → Content → Studio & contact → old URL → Save | — |
| Everything | `git switch redesign/premium-studio && git branch -D geo/llm-visibility` | — |

## After deploying, check live (5 min)
1. `https://buildcraft.tech/llms.txt` and `/llms-full.txt` load as plain text.
2. `https://buildcraft.tech/robots.txt` shows the new groups.
3. View source of `/` and `/about`: JSON-LD name "Jafry Mondol Deep"; Upwork `~01d69a42b78b6bb20f`.
4. Validate with https://validator.schema.org (paste the URL).
5. Cloudflare → AI-bot blocking is off, or set to allow the bots in the matrix (you're checking this).

## What each patch changes
- **02:** llms.txt (summary + key links) and llms-full.txt (full context). Studio name **"Buildcraft Studio"**; location Dhaka; GitHub + portfolio listed; 2023 role = Impressive Security Ltd. (sister concern Safety GPS Tracker). It uses the canonical **C24** wording, the Upwork stats verified live on 2026-12-14 (with the date), and the Minecraft-mod disambiguation.
- **03:** explicit allow groups for OAI-SearchBot, ChatGPT-User, GPTBot, Claude-SearchBot, Claude-User, ClaudeBot, anthropic-ai (retired name, harmless), PerplexityBot, Perplexity-User, Google-Extended, Applebot-Extended, CCBot and meta-externalagent; each repeats `Disallow: /admin`. Bytespider is blocked. The `*` group and sitemap are unchanged.
  Note: per OpenAI's and Perplexity's own docs, their *user-triggered* fetchers (ChatGPT-User, Perplexity-User) may not follow robots.txt. That doesn't matter here, because we allow them.
- **04:** `ENTITY` constants; Person name exactly "Jafry Mondol Deep" + `alternateName` "Jafry" + `alumniOf` + a longer `knowsAbout` list; Organization and WebSite are named **"Buildcraft Studio"** (code constant, independent of the CMS) with `alternateName` "BuildCraft" and "BuildCraft Studio"; Organization also gets a `slogan`, a named `founder`, and the LinkedIn company page in `sameAs`. In every `sameAs`: canonical Upwork URL (GitHub `jafrydeep2` and `jafry.netlify.app` included, both confirmed current on 2026-12-14), duplicates removed. Nothing on screen changes. This also fixes the home page, which builds its JSON-LD from the code defaults.

## Not touched / open
- Studio-name rule (2026-12-14): "Buildcraft Studio" everywhere except page titles (short form "BuildCraft" allowed there).
- Resolved 2026-12-14: GitHub + portfolio current · Dhaka · 2023 role = Impressive Security Ltd. · "Forward Deployed Engineer" is a real freelance role · budget: free-only for now.
- Approved 2026-12-14: 04b, 06b, 05. Team size 2–10 (your decision). Full French/multilingual site: your own project (Phase 3 covers only the preparation).
- Open: LinkedIn quote permissions (07). Approved quotes can be added to /jafry-mondol-deep later as a small patch.
