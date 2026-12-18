// Tells Bing, Yandex and other IndexNow engines that pages changed, so they recrawl sooner.
// Run after a deploy: node scripts/indexnow/submit.mjs            (every URL in the live sitemap)
//                 or: node scripts/indexnow/submit.mjs /about /24-hour-challenge   (only these)
// The key file public/3dfa8189883f5673b3872c847217d9bb.txt must be live at https://buildcraft.tech/3dfa8189883f5673b3872c847217d9bb.txt first.
const HOST = "buildcraft.tech";
const KEY = "3dfa8189883f5673b3872c847217d9bb";
const SITE = `https://${HOST}`;

const paths = process.argv.slice(2);
let urls;
if (paths.length) {
  urls = paths.map((p) => new URL(p, SITE).href);
} else {
  const xml = await (await fetch(`${SITE}/sitemap.xml`)).text();
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));
}
if (!urls.length) throw new Error("No URLs to submit.");

const keyCheck = await fetch(`${SITE}/${KEY}.txt`);
if (!keyCheck.ok || (await keyCheck.text()).trim() !== KEY) {
  throw new Error(`Key file ${SITE}/${KEY}.txt is not live yet. Deploy first.`);
}

const res = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls }),
});
// 200 = accepted, 202 = accepted (key validation pending). Anything else is an error.
console.log(`IndexNow: HTTP ${res.status} for ${urls.length} URL(s)`);
if (res.status !== 200 && res.status !== 202) {
  console.error(await res.text());
  process.exit(1);
}
