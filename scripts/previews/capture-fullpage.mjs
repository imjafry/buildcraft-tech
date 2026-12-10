// Captures a full-page screenshot of each project's live site for the hover-scroll previews.
// Usage (from the repo root, needs Google Chrome installed):
//   npm install --no-save playwright-core@1 sharp@0.33
//   node scripts/previews/capture-fullpage.mjs scripts/previews/projects.json public/work [slug ...]
//   Set PREVIEW_MANIFEST=src/data/full-previews.ts to regenerate the manifest afterwards.
//   projects.json: { "<slug>": "<url>", ... }
// Writes <outDir>/<slug>/full.webp (900px wide, height capped) using installed Google Chrome.
import { chromium } from "playwright-core";
import sharp from "sharp";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const [, , listPath, outDir, ...only] = process.argv;
const projects = JSON.parse(readFileSync(listPath, "utf8"));
const WIDTH = 1440;
const OUT_WIDTH = 900;
const MAX_OUT_HEIGHT = 9000;

/** Collapses long runs of visually empty rows (left by pinned/animated sections) to a short gap. */
async function collapseBlankRuns(buf, minRun = 360, keep = 140) {
  const { data, info } = await sharp(buf).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  const blank = new Uint8Array(height);
  for (let y = 0; y < height; y++) {
    const row = y * width * channels;
    let min = 255,
      max = 0;
    for (let x = 0; x < width; x += 3) {
      const i = row + x * channels;
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    blank[y] = max - min < 6 ? 1 : 0;
  }
  const keepRows = [];
  for (let y = 0; y < height;) {
    if (!blank[y]) {
      keepRows.push(y++);
      continue;
    }
    let end = y;
    while (end < height && blank[end]) end++;
    const run = end - y;
    const n = run >= minRun ? keep : run;
    for (let k = 0; k < n; k++) keepRows.push(y + k);
    y = end;
  }
  if (keepRows.length === height) return buf;
  const rowBytes = width * channels;
  const out = Buffer.alloc(keepRows.length * rowBytes);
  keepRows.forEach((y, i) => data.copy(out, i * rowBytes, y * rowBytes, (y + 1) * rowBytes));
  return sharp(out, { raw: { width, height: keepRows.length, channels } })
    .png()
    .toBuffer();
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = {};
for (const [slug, url] of Object.entries(projects)) {
  if (only.length && !only.includes(slug)) continue;
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => {});
    // Dismiss common cookie banners without accepting tracking where possible.
    for (const label of [
      /refuser|decline|reject|nur notwendige|essentiels/i,
      /accept|accepter|ok|got it|j.?accepte/i,
    ]) {
      const btn = page.getByRole("button", { name: label }).first();
      if (await btn.isVisible().catch(() => false)) {
        await btn.click().catch(() => {});
        break;
      }
    }
    await page.keyboard.press("Escape").catch(() => {});
    // Walk down the page so lazy images and scroll-reveal content load.
    await page.evaluate(async () => {
      const step = 500;
      for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 140));
      }
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 600));
    });
    // Neutralise fixed/sticky chrome that would repeat or float over the capture, and any
    // elements still hidden by entrance animations.
    await page
      .addStyleTag({
        content: `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;scroll-behavior:auto!important}
      [data-aos],.reveal,.fade-in,[class*="reveal"]{opacity:1!important;transform:none!important}`,
      })
      .catch(() => {});
    await page.evaluate(() => {
      for (const el of document.querySelectorAll("body *")) {
        const cs = getComputedStyle(el);
        if (cs.position === "fixed") {
          const r = el.getBoundingClientRect();
          // Floating widgets below the header, and full-screen popups or dimming overlays.
          if (r.top > 80 || r.width * r.height > window.innerWidth * window.innerHeight * 0.4)
            el.style.display = "none";
        }
        if (cs.position === "sticky") el.style.position = "relative";
      }
      // Sites that scroll an inner container instead of the document: let it grow to full height.
      const de = document.documentElement;
      if (de.scrollHeight <= window.innerHeight + 40) {
        for (const el of [de, document.body]) {
          el.style.height = "auto";
          el.style.overflow = "visible";
        }
        for (const el of document.querySelectorAll("body *")) {
          const cs = getComputedStyle(el);
          if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 40) {
            el.style.height = "auto";
            el.style.maxHeight = "none";
            el.style.overflow = "visible";
          }
          if (cs.height === `${window.innerHeight}px` || /100(vh|dvh|svh)/.test(el.style.height))
            el.style.minHeight = "0";
        }
      }
    });
    await page.waitForTimeout(500);
    const png = await page.screenshot({ fullPage: true, type: "png" });
    const resized = await collapseBlankRuns(
      await sharp(png).resize({ width: OUT_WIDTH }).png().toBuffer(),
    );
    const meta = await sharp(resized).metadata();
    let img = sharp(resized);
    if (meta.height > MAX_OUT_HEIGHT)
      img = sharp(resized).extract({ left: 0, top: 0, width: OUT_WIDTH, height: MAX_OUT_HEIGHT });
    mkdirSync(join(outDir, slug), { recursive: true });
    const info = await img.webp({ quality: 70, effort: 5 }).toFile(join(outDir, slug, "full.webp"));
    results[slug] = { ok: true, w: info.width, h: info.height, kb: Math.round(info.size / 1024) };
  } catch (e) {
    results[slug] = { ok: false, error: String(e).slice(0, 160) };
  }
  console.log(slug, JSON.stringify(results[slug]));
  await context.close();
}
await browser.close();

// Regenerate the manifest the site reads (src/data/full-previews.ts) from every capture on disk.
// Run from the repo root so <outDir> is public/work.
import { existsSync, readdirSync, writeFileSync } from "node:fs";
const manifestPath = process.env.PREVIEW_MANIFEST;
if (manifestPath) {
  const entries = [];
  for (const slug of readdirSync(outDir).sort()) {
    const full = join(outDir, slug, "full.webp");
    if (!existsSync(full)) continue;
    const m = await sharp(full).metadata();
    const mobile = existsSync(join(outDir, slug, "mobile.webp"))
      ? `/work/${slug}/mobile.webp`
      : undefined;
    entries.push(
      `  ${JSON.stringify(slug)}: { src: "/work/${slug}/full.webp", width: ${m.width}, height: ${m.height}${mobile ? `, mobile: "${mobile}"` : ""} },`,
    );
  }
  writeFileSync(
    manifestPath,
    `// Generated by scripts/previews/capture-fullpage.mjs — do not edit by hand.\n` +
      `// Full-page captures used by the hover-scroll project previews, keyed by project slug.\n` +
      `export interface FullPreview {\n  src: string;\n  width: number;\n  height: number;\n  mobile?: string;\n}\n\n` +
      `export const fullPreviews: Record<string, FullPreview | undefined> = {\n${entries.join("\n")}\n};\n`,
  );
  console.log(`manifest: ${entries.length} entries → ${manifestPath}`);
}
