# Patch 01 — Admin settings fix (your action, no code) — FINAL

Decision applied: **Option A.** The Founder field stays as it is, so nothing visible changes. The exact name "Jafry Mondol Deep" lives only in the structured data (Patch 04).

## First Admin change: Upwork URL

**Admin → Content → Studio & contact → Social links → the item labelled `Upwork`**

| Subfield | Leave / change | Value to paste |
|---|---|---|
| Label | **Leave exactly as is** | `Upwork` (the About page's "Upwork profile" button finds the link by this label) |
| URL | **Change** | `https://www.upwork.com/freelancers/~01d69a42b78b6bb20f` |

Click **Save**. This fixes the visible "Upwork profile" button on /about and the Upwork links in the footer, contact and work pages.

## Second Admin change: studio name (decided 2026-12-14: "Buildcraft Studio" everywhere)

**Admin → Content → Studio & contact → Studio name**

| Field | Current | Value to paste |
|---|---|---|
| Studio name | `BuildCraft Studio` | `Buildcraft Studio` |

Visible effect: only the footer line changes, from "© 2026 BuildCraft Studio · Jafry" to "© 2026 Buildcraft Studio · Jafry". The structured data no longer reads this field; Patch 04 sets the name in code.

## Things NOT to change in Admin
- **Founder:** leave as is (Option A).
- **LinkedIn company page:** don't add it to Social links. That would add a visible link. Patch 04 adds it to the structured data in code instead.
- **GitHub / Portfolio links:** leave as they are. Confirmed current on 2026-12-14; Patch 04 includes both in `sameAs` and llms.txt lists them.

## Verify (2 min)
1. https://buildcraft.tech/about → "Upwork profile" opens your profile.
2. View source of /about → search `~01d69a42b78b6bb20f`.

## Rollback
Admin → Content → Studio & contact → put the old URL back → Save (the change is also in Admin → Activity).
