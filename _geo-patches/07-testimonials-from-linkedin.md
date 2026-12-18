# 07 — Testimonials from your public LinkedIn recommendations

## Stop-and-decide first: the existing testimonials carousel shows stars

The site's testimonials come from **Admin → Testimonials**, and the home-page carousel (`src/components/site/reviews.tsx`) **shows a star rating for every entry**. The Admin form **requires** a rating (1–5).
LinkedIn recommendations **have no rating**. Entering "5" would show five stars nobody gave, which is a fabricated rating. So:

- **Recommended:** don't put LinkedIn recommendations in Admin → Testimonials. Show them as **plain quotes without stars** in a "What clients and colleagues say" block on the new `/jafry-mondol-deep` fact sheet (Patch 05). That page is new code, so nothing existing changes.
- **Alternative (needs your approval, it modifies existing code):** make the rating optional and hide the stars when it's empty. Two existing files (`reviews.tsx`, plus the Admin field definition) and possibly a database change, which is too much for a nice-to-have. Not recommended now.
- **Upwork reviews do have real ratings** (5.0), so those can go in Admin → Testimonials as normal (section C).
- **No `Review` / `AggregateRating` structured data for any of these.** Google treats reviews a business hosts about itself as "self-serving" and doesn't show them as review stars, so the markup would add risk and no benefit.

## Permission: ask all three before publishing
Their text is public on LinkedIn, but putting someone's name, title and words on your commercial site is a different use. Ask first. It's polite, it protects you, and a "yes" often comes with a corrected or longer quote.

| # | Recommender | Relationship (as LinkedIn shows it) | Use? | Permission |
|---|---|---|---|---|
| 1 | **Rob Guedry**, Co-Founder, NextBestRoom/RoomOpsLive Hotel Management Software | Client, Sept 28 2026 | **Yes, the strongest** (multi-year project, on time, accurate) | **Ask** |
| 2 | **Tilda Barliya PhD**, Founder of Tilda AI | Client, Sept 28 2026 | Yes | **Ask**. The text has a typo ("very kid", likely "kind"); ask whether she's happy for it to be corrected |
| 3 | **Tarek Ahmed**, Senior software engineer & architect | Managed you directly at **Chromacare**, Sept 27 2026 | Yes, for mobile/React Native proof | **Ask**. It names a current client/employer and its tech (on-device ML), so also check your Chromacare agreement allows naming them publicly |
| 4 | Nibras Khan, AI-First Product Designer & UX Lead | Same team, 2022 | Optional (colleague, older) | Ask |
| 5 | Ashraful Islam Sheiblu, Lead Software Engineer, Medina Tech | Same team, 2022 | Skip (typos, older) | — |
| 6 | Hasidul Islam, Software Engineer, Propylon | Same team, 2022 | Skip (older, generic) | — |
| 7 | Abubakkar Shiddique | Same team, 2020 | Skip (older) | — |

**Message to send each recommender (LinkedIn DM or email):**
```
Hi [first name], thank you again for the recommendation on LinkedIn — it means a lot.
I'm adding a short "what clients say" section to buildcraft.tech. Would you be OK with me quoting this part of your recommendation there, with your name and title?

"[excerpt]"
— [Name], [Title]

Happy to adjust or shorten it, or leave it out entirely — just let me know.
```

## A. Draft quotes (verbatim excerpts, only visible public text; nothing added)
The LinkedIn page cut recommendations 2 and 3 at "… more". These excerpts use only the text shown before the cut. Paste the full text from LinkedIn yourself if you want more.

1. **Rob Guedry**, Co-Founder, NextBestRoom/RoomOpsLive Hotel Management Software · Client
   > "Jafry has been the primary software engineer and developer on a React front end project for my startup hotel software platform. … He has delivered on all of our requirements on time and with high accuracy."

2. **Tarek Ahmed**, Senior software engineer & architect · Led Jafry at Chromacare
   > "He handled complex camera and hardware integrations, as well as on-device ML for image capture using Expo. Jafry consistently took ownership of challenging technical problems and delivered reliable solutions."

3. **Tilda Barliya PhD**, Founder of Tilda AI · Client
   > "…he is highly professional, very experienced, dedicated to the project… Jafry helped me with a project i was having troubles, and he made the entire platform works very smoothly and efficiently"
   *(Verbatim, including grammar. If she agrees to a light correction: "…helped me with a project I was having trouble with, and made the entire platform work smoothly and efficiently.")*

4. *(optional)* **Nibras Khan**, AI-First Product Designer & UX Lead · Colleague
   > "Jafry is an extremely talented frontend engineer. He always delivers his responsibilities with perfection and in time."

Each quote links to `https://www.linkedin.com/in/jafrydeep/details/recommendations/` ("See on LinkedIn"), which makes them easy to verify.

## B. Placement
On `/jafry-mondol-deep` (Patch 05, section 6). Only the quotes whose recommender said **yes** go into the patch. Until then the section uses the two Upwork reviews already on your About page.

## C. Upwork review you can add to Admin → Testimonials now (real 5.0 rating)
From your public Upwork work history (Nov 15–17 2026, "Custom Portfolio Website with Modern UI/UX"). The public page cuts the quote at "…See more". Open the review on Upwork and paste the full text.

| Field | Value |
|---|---|
| Client name | `Upwork client` (Upwork doesn't show client names publicly) |
| Role / Company | leave empty |
| Rating | `5` (the actual rating) |
| Quote | Full text from Upwork, starting "Great work! I'm really happy with the results…" |
| Source | Upwork |
| Link to original review | `https://www.upwork.com/freelancers/~01d69a42b78b6bb20f` |
| Approved / Published | ✔ / ✔ |
