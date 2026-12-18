# Patch 03 — AI-crawler policy: matrix for approval (no patch written yet)

Current `public/robots.txt`: `User-agent: *` / `Allow: /` / `Disallow: /admin`. That already allows every AI crawler.
The patch below makes the policy explicit per bot, and fixes one trap first.

**The trap:** a crawler that finds a group naming it *ignores* the `*` group entirely. So every named
group must repeat `Disallow: /admin` and `/admin/`, or naming a bot would accidentally open `/admin` to it.
(Admin is noindex and login-protected anyway, but robots should stay consistent.)

| Bot (user-agent token) | Operator | Purpose | Affects LLM answers how | Recommendation | Rationale |
|---|---|---|---|---|---|
| `OAI-SearchBot` | OpenAI | Search index for ChatGPT search | Citations/links in ChatGPT search answers | **Allow** | Core retrieval pathway for the money prompts |
| `ChatGPT-User` | OpenAI | Fetches a page when a user/GPT asks | Live reading of your pages in a chat | **Allow** | User-triggered; blocking loses live citations |
| `GPTBot` | OpenAI | Model training | Whether future models "know" you without search | **Allow** | You *want* to be in training data: unaided brand recall for "who is Jafry Mondol Deep" |
| `Claude-SearchBot` | Anthropic | Search index for Claude | Citations in Claude web answers | **Allow** | Retrieval |
| `Claude-User` | Anthropic | User-triggered fetch | Live reading in Claude | **Allow** | Retrieval |
| `ClaudeBot` | Anthropic | Training | Unaided recall | **Allow** | Same as GPTBot |
| `anthropic-ai` | Anthropic (legacy token) | Older training token | — | **Allow** (listed for completeness) | Harmless; some old guides still reference it |
| `PerplexityBot` | Perplexity | Search index | Perplexity citations | **Allow** | Perplexity cites heavily and shows links |
| `Perplexity-User` | Perplexity | User-triggered fetch | Live reading | **Allow** | Retrieval |
| `Googlebot` | Google | Search + **AI Overviews / AI Mode** | AI Overviews use the normal search index | **Allow** (already via `*`) | Never block |
| `Google-Extended` | Google | Gemini training/grounding control token (not a separate crawler) | Gemini app answers; Google states it does not affect Search or AI Overviews | **Allow** | Visibility in Gemini |
| `Bingbot` | Microsoft | Bing index → Copilot, and a source for ChatGPT search | Copilot + ChatGPT search | **Allow** (already via `*`) | Never block |
| `Applebot-Extended` | Apple | Apple Intelligence training control | Apple AI features | **Allow** | Low cost |
| `CCBot` | Common Crawl | Open web corpus used by many model builders | Indirect: open-model training | **Allow** | Broad, cheap reach into training sets |
| `meta-externalagent` | Meta | Meta AI training/retrieval | Meta AI | **Allow** | Low cost |
| `Bytespider` | ByteDance | Training (Doubao etc.) | Negligible for your target buyers (CH/UK/EU/US) | **Block** — or allow; your call | Widely reported as aggressive and not always robots-compliant; little upside. Blocking is mostly symbolic |

**Recommendation in one line:** allow every search, user-triggered *and* training crawler (you are a
service business that wants to be known), block only Bytespider, and repeat the `/admin` rules in every group.

## Two checks outside the code (your action, 5 min)

1. **Cloudflare dashboard → your zone → Security / AI Crawl Control (a.k.a. "Block AI bots", Bot Fight Mode).**
   Cloudflare can block AI crawlers at the edge *regardless of robots.txt*, and can also replace robots.txt
   with a "managed" version. Your live robots.txt is your own file (so managed robots is off), but please
   confirm AI-bot blocking is **off** or set to allow the bots above. If it is on, robots.txt changes do nothing.
2. Server-log verification plan comes in Phase 3 (Cloudflare logs / analytics filtered by these user agents).

## Draft of what the patch will contain (for review — not applied)

```txt
# AI search and assistant crawlers: allowed (retrieval, user-triggered and training)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: GPTBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: ClaudeBot
User-agent: anthropic-ai
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
User-agent: Applebot-Extended
User-agent: CCBot
User-agent: meta-externalagent
Allow: /
Disallow: /admin
Disallow: /admin/

# Low-value training crawler: blocked
User-agent: Bytespider
Disallow: /

# Everyone else (unchanged)
User-agent: *
Allow: /
Disallow: /admin
Disallow: /admin/

Sitemap: https://buildcraft.tech/sitemap.xml
```

Diff size: `public/robots.txt` — about 22 lines added above the existing block; the 5 existing lines are kept as they are.
Rollback: restore the previous 5-line file (`git checkout -- public/robots.txt`).



**Status: APPROVED 2026-12-14 (allow all, block Bytespider only). Patch: `03-robots-ai-crawlers.patch`. Tokens checked against OpenAI, Anthropic and Perplexity crawler documentation.**
