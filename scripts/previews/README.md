# Full-page project previews

Project cards (home, /work, services "related work" and the 24-hour challenge) show each
site in a browser frame that scrolls top to bottom on hover. They use a full-page capture
per project, not a live iframe: captures load fast, scroll precisely, never show cookie
banners or third-party trackers, and keep working if a preview deployment goes down.
The case-study page keeps its live preview.

## Refresh or add captures

Needs Google Chrome installed. From the repo root:

```sh
npm install --no-save playwright-core@1 sharp@0.33
PREVIEW_MANIFEST=src/data/full-previews.ts \
  node scripts/previews/capture-fullpage.mjs scripts/previews/projects.json public/work
```

- Add a project: put `"<slug>": "<live url>"` in `projects.json`, then run the command
  with the slug at the end to capture only that one.
- Output: `public/work/<slug>/full.webp` (900px wide, at most 9000px tall) and the
  regenerated manifest `src/data/full-previews.ts`.
- A project without a capture falls back to its static cover automatically.
- Format the manifest afterwards: `npx prettier --write src/data/full-previews.ts`.
- Check new captures by eye: sites with heavy scroll animations can need a manual fix.
