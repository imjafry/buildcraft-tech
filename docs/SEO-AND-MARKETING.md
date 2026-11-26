# SEO & marketing playbook — buildcraft.tech

No website can be *guaranteed* the #1 Google spot — rankings depend on competition, content and
reputation earned over time. The code side is done; the steps below are what moves rankings.

## Already built into the site
- Unique title, description, canonical, Open Graph (with a 1200×630 sharing image) and Twitter tags on every public page; editable per page in **Admin → SEO** and per case study in **Admin → Portfolio**.
- Structured data (JSON-LD): ProfessionalService + WebSite on the home page, Person on About, Service entries on Services and the 24-hour challenge, FAQPage on the challenge page, ItemList on Work, CreativeWork + BreadcrumbList on case studies.
- `/sitemap.xml` generated from the database (published case studies with images and last-modified dates; noindexed pages excluded) and `robots.txt` that blocks `/admin`.
- Permanent redirects: managed in **Admin → SEO → Redirects**; renaming a published case study adds one automatically. The old placeholder URLs `/work/project-1…4` redirect to `/work`.
- `/admin` pages are `noindex, nofollow`.
- Server-rendered HTML, semantic headings, alt text, fast fonts, mobile-friendly layouts.
- Cookie consent with **Google Consent Mode v2** (analytics/ads denied until the visitor agrees) and a `/privacy` page.

## Environment variables (optional)
| Variable | Purpose |
| --- | --- |
| `VITE_GA_MEASUREMENT_ID` | Google Analytics 4 ID (`G-XXXXXXX`). Loads only after analytics consent. |
| `VITE_GOOGLE_SITE_VERIFICATION` | Search Console HTML-tag verification code. |

## Step 1 — Google Search Console (most important, free)
1. Go to https://search.google.com/search-console and add a **Domain** property for `buildcraft.tech` (DNS TXT verification) — or a URL-prefix property and set `VITE_GOOGLE_SITE_VERIFICATION`.
2. Sitemaps → submit `https://buildcraft.tech/sitemap.xml`.
3. URL Inspection → request indexing for `/`, `/services`, `/work`, `/contact`.
4. Check "Pages" and "Core Web Vitals" reports weekly.
5. Repeat in **Bing Webmaster Tools** (import from Search Console in one click).

## Step 2 — Google Business Profile (local + brand searches)
Create a profile at https://business.google.com as a service-area business in Dhaka, category "Software company" / "Website designer", link the website, add photos and ask every client for a Google review.

## Step 3 — Google Analytics 4
Create a GA4 property, copy the Measurement ID into `VITE_GA_MEASUREMENT_ID`, publish, then mark `generate_lead` (contact form) as a key event.

## Step 4 — Google Ads (paid, optional)
1. Create an account at https://ads.google.com → link GA4 and Search Console.
2. Campaign type **Search**, goal **Leads**. Start with a small daily budget (e.g. $10–20).
3. Ad groups by service: "custom web app development", "SaaS development company", "Next.js developer for hire", "e-commerce website developer", "API development services".
4. Landing page: `/contact` or `/services`. Add sitelinks for Work, Process, Contact.
5. Add negative keywords: "free", "jobs", "course", "tutorial", "salary".
6. Conversion tracking: import the GA4 `generate_lead` event. Consent Mode is already in place.
7. Review search terms weekly; pause terms that don't convert.

## Step 5 — Content & authority (what actually ranks)
- Replace every `[placeholder]` (email, stats, case studies, testimonials) with real content — thin/placeholder pages rank poorly.
- Write 2–4 in-depth articles a month targeting buyer questions ("How much does a SaaS MVP cost?", "Next.js vs React for startups").
- Earn backlinks: Clutch, GoodFirms, DesignRush, Upwork profile, LinkedIn company page, GitHub, dev.to/Medium cross-posts, guest posts, client "built by" credits.
- Keep the same name/address/links everywhere (NAP consistency).
- Share each case study on LinkedIn and X with the page link.

## Step 6 — Social previews
After publishing, test links in https://www.opengraph.xyz and the LinkedIn Post Inspector. Consider designing a 1200×630 share image and adding it as `og:image` per page.
