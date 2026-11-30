/**
 * Real website inspection: fetches the homepage (and a few contact pages on the same site) and
 * measures what can be measured from HTML and headers. Every finding carries the URL and the
 * excerpt it came from, so nothing is inferred from search snippets.
 */
import {
  safeFetch,
  domainOf,
  UnsafeUrlError,
  type SafeFetchOptions,
  type SafeResponse,
} from "./safe-fetch.server";
import { looksBlocked } from "./providers/zenrows.server";

export interface FreePlatform {
  platform: string;
  pattern: RegExp;
}

export const FREE_SUBDOMAINS: FreePlatform[] = [
  { platform: "Wix (free subdomain)", pattern: /\.wixsite\.com$|\.wix\.com$|\.editorx\.io$/ },
  { platform: "Weebly (free subdomain)", pattern: /\.weebly\.com$|\.weeblysite\.com$/ },
  {
    platform: "Jimdo (free subdomain)",
    pattern: /\.jimdosite\.com$|\.jimdofree\.com$|\.jimdo\.com$/,
  },
  { platform: "Google Sites", pattern: /^sites\.google\.com$/ },
  { platform: "Google Business Profile site", pattern: /\.business\.site$/ },
  { platform: "WordPress.com (free subdomain)", pattern: /\.wordpress\.com$/ },
  { platform: "Blogger", pattern: /\.blogspot\.[a-z.]+$/ },
  { platform: "GoDaddy (free subdomain)", pattern: /\.godaddysites\.com$/ },
  { platform: "Square Online (free subdomain)", pattern: /\.square\.site$/ },
  { platform: "Webnode (free subdomain)", pattern: /\.webnode\.[a-z.]+$/ },
  { platform: "SITE123 (free subdomain)", pattern: /\.site123\.me$/ },
  { platform: "Strikingly (free subdomain)", pattern: /\.mystrikingly\.com$|\.strikingly\.com$/ },
  { platform: "Carrd (free subdomain)", pattern: /\.carrd\.co$/ },
  { platform: "Webflow (staging subdomain)", pattern: /\.webflow\.io$/ },
  {
    platform: "One.com / Simbla / other builder subdomain",
    pattern: /\.simbla\.com$|\.one\.com$|\.yolasite\.com$/,
  },
];

export function freeSubdomainPlatform(url: string): string | null {
  let host = "";
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
  return FREE_SUBDOMAINS.find((f) => f.pattern.test(host))?.platform ?? null;
}

const SOCIAL_ONLY =
  /(^|\.)(facebook|instagram|tiktok|linktr\.ee|linkedin|twitter|x)\.com$|(^|\.)linktr\.ee$|(^|\.)tripadvisor\./;
export const isSocialUrl = (url: string) => {
  try {
    return SOCIAL_ONLY.test(new URL(url).hostname.replace(/^www\.|^m\./, ""));
  } catch {
    return false;
  }
};

export function detectPlatform(html: string, headers: Record<string, string>): string {
  const gen = /<meta[^>]+name=["']generator["'][^>]+content=["']([^"']+)/i.exec(html)?.[1] ?? "";
  const h = (headers["x-powered-by"] ?? "") + " " + (headers["server"] ?? "");
  if (/wix\.com|wixstatic|X-Wix/i.test(html) || /wix/i.test(gen)) return "Wix";
  if (/squarespace/i.test(gen) || /static1\.squarespace\.com/.test(html)) return "Squarespace";
  if (/jimdo/i.test(gen) || /jimdo(cdn)?\.com/.test(html)) return "Jimdo";
  if (/weebly/i.test(gen) || /editmysite\.com/.test(html)) return "Weebly";
  if (/webflow/i.test(gen) || /data-wf-page/.test(html)) return "Webflow";
  if (/shopify/i.test(gen) || /cdn\.shopify\.com/.test(html)) return "Shopify";
  if (/wordpress/i.test(gen) || /\/wp-content\//.test(html))
    return gen ? gen.replace(/\s+/g, " ").slice(0, 40) : "WordPress";
  if (/joomla/i.test(gen)) return "Joomla";
  if (/drupal/i.test(gen) || /Drupal/i.test(h)) return "Drupal";
  if (/godaddy|websites\.godaddy/i.test(html)) return "GoDaddy Website Builder";
  if (gen) return gen.slice(0, 40);
  return "";
}

const BOOKING_PATTERNS = [
  /opentable\.|thefork\.|resy\.com|sevenrooms|quandoo|bookatable|covermanager|zenchef|tablein/i,
  /booksy\.com|fresha\.com|treatwell\.|planity\.|setmore|simplybook|acuityscheduling|calendly\.com|square\.site\/book|squareup\.com\/appointments/i,
  /doctolib\.|jameda\.|doctoralia\.|miodottore\.|zocdoc/i,
  /booking\.com|siteminder|cloudbeds|mews\.|beds24|littlehotelier|synxis|bookassist|guestcentric/i,
  /mindbodyonline|glofox|momence|eversports|bsport|clubright/i,
];
/** Booking calls-to-action (not merely the word "reservation" or a reservas@ address). */
const BOOKING_WORDS =
  /\b(book (now|online|a table|an appointment|your (table|appointment|stay))|reserve (now|online|a table)|make a reservation|reservar (mesa|ahora|online|agora)|faça a sua reserva|haga su reserva|réserver (une table|en ligne|maintenant)|prenota (ora|online|un tavolo)|jetzt buchen|termin (buchen|vereinbaren)|online buchen|tisch reservieren|afspraak maken|boka (bord|tid|nu)|varaa (pöytä|aika)|zarezerwuj)\b/i;

export interface HtmlAnalysis {
  title: string;
  metaDescription: string;
  lang: string;
  hasViewport: boolean;
  h1Count: number;
  imageCount: number;
  imagesWithoutAlt: number;
  scriptCount: number;
  stylesheetCount: number;
  formCount: number;
  hasContactForm: boolean;
  hasBooking: boolean;
  bookingEvidence: string;
  hasStructuredData: boolean;
  hasOpenGraph: boolean;
  hasFavicon: boolean;
  copyrightYear: number | null;
  copyrightExcerpt: string;
  legacyMarkup: string[];
  jqueryVersion: string | null;
  mixedContent: number;
  telLinks: string[];
  mailtoLinks: string[];
  internalLinks: string[];
  externalLinks: string[];
  closedNotice: string;
  textSample: string;
  wordCount: number;
}

const decodeEntities = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#64;/g, "@")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));

export function visibleText(html: string) {
  return decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

function attrAll(html: string, tag: string, attr: string) {
  const re = new RegExp(`<${tag}\\b[^>]*\\b${attr}\\s*=\\s*["']([^"']*)["']`, "gi");
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) out.push(decodeEntities(m[1]!.trim()));
  return out;
}

export function analyzeHtml(html: string, pageUrl: string, now = new Date()): HtmlAnalysis {
  const text = visibleText(html);
  const base = new URL(pageUrl);
  const hrefs = attrAll(html, "a", "href");
  const internal = new Set<string>();
  const external = new Set<string>();
  for (const h of hrefs) {
    if (/^(mailto|tel|javascript|whatsapp|sms):/i.test(h) || h.startsWith("#")) continue;
    try {
      const u = new URL(h, base);
      if (!/^https?:$/.test(u.protocol)) continue;
      u.hash = "";
      if (domainOf(u.toString()) === domainOf(base.toString())) internal.add(u.toString());
      else external.add(u.toString());
    } catch {
      /* ignore bad href */
    }
  }
  const imgs = html.match(/<img\b[^>]*>/gi) ?? [];
  const noAlt = imgs.filter((t) => !/\balt\s*=\s*["'][^"']+["']/i.test(t)).length;
  const yearMatches = [
    ...text.matchAll(/(?:©|&copy;|\(c\)|copyright)\s*(?:\d{4}\s*[-–]\s*)?((?:19|20)\d{2})/gi),
  ];
  const years = yearMatches.map((m) => Number(m[1])).filter((y) => y <= now.getFullYear() + 1);
  const copyrightYear = years.length ? Math.max(...years) : null;
  const copyrightExcerpt = yearMatches.length
    ? text.slice(Math.max(0, yearMatches.at(-1)!.index! - 40), yearMatches.at(-1)!.index! + 60)
    : "";
  const legacy: string[] = [];
  if (/<font\b/i.test(html)) legacy.push("<font> tags");
  if (/<center\b/i.test(html)) legacy.push("<center> tags");
  if (/<marquee\b|<blink\b/i.test(html)) legacy.push("<marquee>/<blink> tags");
  if (/<frameset\b|<frame\b/i.test(html)) legacy.push("frames");
  if (/\.swf\b|application\/x-shockwave-flash/i.test(html)) legacy.push("Flash content");
  if ((html.match(/<table\b/gi) ?? []).length >= 6 && !/<(nav|header|main|section)\b/i.test(html))
    legacy.push("table-based layout");
  const jq = /jquery[.-]?(\d\.\d+(?:\.\d+)?)(?:\.min)?\.js/i.exec(html)?.[1] ?? null;
  const mixed =
    base.protocol === "https:"
      ? (html.match(/<(img|script|link|iframe)\b[^>]+(src|href)=["']http:\/\//gi) ?? []).length
      : 0;
  const bookingHref = [
    ...hrefs,
    ...attrAll(html, "iframe", "src"),
    ...attrAll(html, "script", "src"),
  ].find((h) => BOOKING_PATTERNS.some((p) => p.test(h)));
  const bookingWord = BOOKING_WORDS.exec(text.replace(/\S+@\S+/g, " "))?.[0];
  const forms = html.match(/<form\b[\s\S]*?<\/form>/gi) ?? [];
  const contactForm = forms.some((f) =>
    /type=["']email["']|name=["'][^"']*(mail|message|nachricht|mensaje|messaggio)/i.test(f),
  );
  const closed =
    /\b(permanently closed|we are closed for good|we have closed|definitivamente cerrado|encerrado definitivamente|dauerhaft geschlossen|définitivement fermé|chiuso definitivamente)\b/i.exec(
      text,
    )?.[0] ?? "";
  return {
    title: decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1]?.trim() ?? "").slice(
      0,
      200,
    ),
    metaDescription: (
      /<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)/i.exec(html)?.[1] ??
      /<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i.exec(html)?.[1] ??
      ""
    ).slice(0, 400),
    lang: /<html[^>]+lang=["']([^"']+)/i.exec(html)?.[1] ?? "",
    hasViewport:
      /<meta[^>]+name=["']viewport["'][^>]*width=device-width/i.test(html) ||
      /<meta[^>]+content=["'][^"']*width=device-width[^>]+name=["']viewport/i.test(html),
    h1Count: (html.match(/<h1\b/gi) ?? []).length,
    imageCount: imgs.length,
    imagesWithoutAlt: noAlt,
    scriptCount: (html.match(/<script\b/gi) ?? []).length,
    stylesheetCount: (html.match(/<link[^>]+rel=["']stylesheet/gi) ?? []).length,
    formCount: forms.length,
    hasContactForm: contactForm,
    hasBooking: Boolean(bookingHref || bookingWord),
    bookingEvidence: bookingHref
      ? `Booking link: ${bookingHref.slice(0, 160)}`
      : bookingWord
        ? `Text: “${bookingWord}”`
        : "",
    hasStructuredData: /application\/ld\+json/i.test(html),
    hasOpenGraph: /property=["']og:/i.test(html),
    hasFavicon: /rel=["'](shortcut )?icon["']/i.test(html),
    copyrightYear,
    copyrightExcerpt: copyrightExcerpt.trim(),
    legacyMarkup: legacy,
    jqueryVersion: jq,
    mixedContent: mixed,
    telLinks: hrefs.filter((h) => /^tel:/i.test(h)).map((h) => h.slice(4)),
    mailtoLinks: hrefs.filter((h) => /^mailto:/i.test(h)).map((h) => h.slice(7).split("?")[0]!),
    internalLinks: [...internal].slice(0, 200),
    externalLinks: [...external].slice(0, 200),
    closedNotice: closed,
    textSample: text.slice(0, 4000),
    wordCount: text ? text.split(" ").length : 0,
  };
}

// --------------------------------------------------------------- contacts
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,24}/gi;
const BAD_EMAIL_DOMAINS =
  /(example\.(com|org)|sentry\.io|wixpress\.com|sentry-next\.wixpress|domain\.com|email\.com|yourdomain|godaddy\.com|squarespace\.com|mysite\.com)$/i;

export interface FoundContact {
  kind: "email" | "phone" | "whatsapp" | "person";
  value: string;
  sourceUrl: string;
  excerpt: string;
  explicit: boolean;
}

export function normalizePhone(raw: string) {
  const s = raw.replace(/[^\d+]/g, "");
  if (s.startsWith("00")) return `+${s.slice(2)}`;
  return s;
}

export function extractContacts(html: string, pageUrl: string): FoundContact[] {
  const out: FoundContact[] = [];
  const text = visibleText(html);
  const deob = text
    .replace(/\s*(\[at\]|\(at\)|\{at\}| at )\s*/gi, "@")
    .replace(/\s*(\[dot\]|\(dot\)| dot )\s*/gi, ".");
  const ctx = (src: string, idx: number) => src.slice(Math.max(0, idx - 50), idx + 80).trim();
  const seen = new Set<string>();
  const addEmail = (raw: string, excerpt: string) => {
    const v = raw
      .toLowerCase()
      .replace(/^mailto:/, "")
      .replace(/[.,;]+$/, "");
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(v)) return;
    if (/\.(png|jpe?g|gif|webp|svg|css|js)$/.test(v) || BAD_EMAIL_DOMAINS.test(v)) return;
    if (seen.has(`e:${v}`)) return;
    seen.add(`e:${v}`);
    out.push({
      kind: "email",
      value: v,
      sourceUrl: pageUrl,
      excerpt: excerpt.slice(0, 200),
      explicit: true,
    });
  };
  for (const m of html.matchAll(/href=["']mailto:([^"'?]+)/gi))
    addEmail(decodeEntities(decodeURIComponent(m[1]!)), `mailto link: ${m[1]}`);
  for (const m of deob.matchAll(EMAIL_RE)) addEmail(m[0], ctx(deob, m.index ?? 0));

  // WhatsApp: only explicit links or a number labelled WhatsApp in the page text.
  const wa = new Set<string>();
  for (const m of html.matchAll(
    /href=["'](https?:\/\/(?:wa\.me\/|api\.whatsapp\.com\/send\?phone=|chat\.whatsapp\.com\/|web\.whatsapp\.com\/send\?phone=)[^"']+|whatsapp:\/\/send\?phone=[^"']+)/gi,
  )) {
    const link = decodeEntities(m[1]!);
    const num = /wa\.me\/(\+?\d{6,15})|phone=(\+?\d{6,15})/i.exec(link);
    const digits = num ? normalizePhone(num[1] ?? num[2] ?? "") : "";
    if (digits && !wa.has(digits)) {
      wa.add(digits);
      out.push({
        kind: "whatsapp",
        value: digits.startsWith("+") ? digits : `+${digits}`,
        sourceUrl: pageUrl,
        excerpt: `WhatsApp link: ${link.slice(0, 120)}`,
        explicit: true,
      });
    }
  }
  for (const m of text.matchAll(/whats\s?app[^0-9+]{0,20}(\+?[\d][\d\s().-]{7,18}\d)/gi)) {
    const digits = normalizePhone(m[1]!);
    if (digits.replace(/\D/g, "").length >= 8 && !wa.has(digits)) {
      wa.add(digits);
      out.push({
        kind: "whatsapp",
        value: digits,
        sourceUrl: pageUrl,
        excerpt: ctx(text, m.index ?? 0),
        explicit: true,
      });
    }
  }
  const phones = new Set<string>();
  for (const m of html.matchAll(/href=["']tel:([^"']+)/gi)) {
    const p = normalizePhone(decodeURIComponent(m[1]!));
    if (p.replace(/\D/g, "").length >= 7 && !phones.has(p)) {
      phones.add(p);
      out.push({
        kind: "phone",
        value: p,
        sourceUrl: pageUrl,
        excerpt: `tel link: ${m[1]}`,
        explicit: true,
      });
    }
  }
  // Contact person, only when explicitly labelled as owner/manager (common on Impressum pages).
  const person =
    /\b(?:Inhaber(?:in)?|Geschäftsführer(?:in)?|Owner|Proprietor|Founder|Propietari[oa]|Proprietári[oa]|Titolare|Gérant(?:e)?|Eigenaar|Ägare|Directeur|Managing Director)\s*[:\-–]\s*((?:[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+\s){1,3}[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ'’-]+)(?![a-zà-öø-ÿ'’-])(?!\s*:)/u.exec(
      text,
    );
  if (person)
    out.push({
      kind: "person",
      value: person[1]!.trim(),
      sourceUrl: pageUrl,
      excerpt: ctx(text, person.index),
      explicit: true,
    });
  return out;
}

const CONTACT_LINK =
  /(contact|kontakt|contacto|contato|contatti|contacts|impressum|imprint|about|uber-uns|ueber-uns|sobre|chi-siamo|qui-sommes|over-ons|om-oss|reserv|booking|book|legal|aviso-legal|mentions)/i;

export interface InspectionPage {
  url: string;
  finalUrl: string;
  status: number;
  elapsedMs: number;
  bytes: number;
}

export interface Inspection {
  requestedUrl: string;
  reachable: boolean;
  error: string;
  finalUrl: string;
  status: number | null;
  https: boolean;
  httpsAvailable: boolean | null;
  chain: { url: string; status: number }[];
  headers: Record<string, string>;
  elapsedMs: number;
  bytes: number;
  platform: string;
  freeSubdomain: string | null;
  analysis: HtmlAnalysis | null;
  pages: InspectionPage[];
  contacts: FoundContact[];
  brokenLinks: { url: string; status: number | string }[];
  /** Set when the site blocked our direct fetch and pages were read through a scraping API. */
  fetchedVia?: string | null;
  /** Why the direct fetch was not used (blocked status, challenge page or network error). */
  directError?: string;
}

/** Fetches a page through a scraping API (e.g. ZenRows) when the site blocks direct requests. */
export type FallbackFetch = (url: string) => Promise<{ response: SafeResponse; via: string }>;

export type InspectOptions = SafeFetchOptions & {
  maxPages?: number;
  checkLinks?: number;
  fallbackFetch?: FallbackFetch;
};

/** Direct fetch first; if the site blocks it, retry once through the fallback. */
async function fetchPage(
  url: string,
  opts: InspectOptions,
  timeoutMs?: number,
): Promise<{ page: SafeResponse; via: string | null; directError: string }> {
  const { fallbackFetch } = opts;
  const direct = stripFallback(opts);
  let page: SafeResponse | null = null;
  let directError = "";
  try {
    page = await safeFetch(url, timeoutMs ? { ...direct, timeoutMs } : direct);
    if (!looksBlocked(page.status, page.body, page.headers))
      return { page, via: null, directError };
    directError = `Direct request was blocked (HTTP ${page.status}).`;
  } catch (error) {
    if (error instanceof UnsafeUrlError || !fallbackFetch) throw error;
    directError = (error as Error).message;
  }
  if (!fallbackFetch) return { page: page!, via: null, directError };
  try {
    const r = await fallbackFetch(url);
    return { page: r.response, via: r.via, directError };
  } catch (error) {
    if (page) return { page, via: null, directError };
    throw new Error(`${directError} Fallback failed: ${(error as Error).message}`.slice(0, 400));
  }
}

function stripFallback(opts: InspectOptions): SafeFetchOptions {
  const { fallbackFetch: _f, maxPages: _m, checkLinks: _c, ...rest } = opts;
  return rest;
}

export async function inspectWebsite(
  rawUrl: string,
  opts: InspectOptions = {},
): Promise<Inspection> {
  const result: Inspection = {
    requestedUrl: rawUrl,
    reachable: false,
    error: "",
    finalUrl: "",
    status: null,
    https: false,
    httpsAvailable: null,
    chain: [],
    headers: {},
    elapsedMs: 0,
    bytes: 0,
    platform: "",
    freeSubdomain: freeSubdomainPlatform(rawUrl),
    analysis: null,
    pages: [],
    contacts: [],
    brokenLinks: [],
    fetchedVia: null,
  };
  let home: SafeResponse | null = null;
  try {
    const r = await fetchPage(rawUrl, opts);
    home = r.page;
    result.fetchedVia = r.via;
    if (r.directError) result.directError = r.directError;
  } catch (error) {
    result.error = (error as Error).message;
  }
  // If the listed address is http://, check whether https works at all.
  if (rawUrl.startsWith("http://")) {
    try {
      const https = await safeFetch(rawUrl.replace(/^http:/, "https:"), {
        ...stripFallback(opts),
        method: "HEAD",
        timeoutMs: 8000,
      });
      result.httpsAvailable = https.status < 400 && https.finalUrl.startsWith("https:");
    } catch {
      result.httpsAvailable = false;
    }
  }
  if (!home) return result;
  result.finalUrl = home.finalUrl;
  result.status = home.status;
  result.chain = home.chain;
  result.headers = home.headers;
  result.elapsedMs = home.elapsedMs;
  result.bytes = home.bytes;
  result.https = home.finalUrl.startsWith("https:");
  if (result.httpsAvailable === null) result.httpsAvailable = result.https;
  result.freeSubdomain = result.freeSubdomain ?? freeSubdomainPlatform(home.finalUrl);
  result.pages.push({
    url: rawUrl,
    finalUrl: home.finalUrl,
    status: home.status,
    elapsedMs: home.elapsedMs,
    bytes: home.bytes,
  });
  if (home.status >= 400 || !/html/i.test(home.headers["content-type"] ?? "text/html")) {
    result.error = `The homepage answered with HTTP ${home.status}.`;
    result.reachable = home.status < 400;
    return result;
  }
  result.reachable = true;
  result.analysis = analyzeHtml(home.body, home.finalUrl);
  result.platform = detectPlatform(home.body, home.headers);
  result.contacts.push(...extractContacts(home.body, home.finalUrl));

  const candidates = result.analysis.internalLinks
    .filter((l) => CONTACT_LINK.test(new URL(l).pathname))
    .slice(0, opts.maxPages ?? 3);
  for (const link of candidates) {
    try {
      const { page } = result.fetchedVia
        ? await fetchPage(link, opts, 10_000)
        : { page: await safeFetch(link, { ...stripFallback(opts), timeoutMs: 10_000 }) };
      result.pages.push({
        url: link,
        finalUrl: page.finalUrl,
        status: page.status,
        elapsedMs: page.elapsedMs,
        bytes: page.bytes,
      });
      if (page.status >= 400) result.brokenLinks.push({ url: link, status: page.status });
      else if (domainOf(page.finalUrl) === domainOf(home.finalUrl))
        result.contacts.push(...extractContacts(page.body, page.finalUrl));
    } catch (error) {
      result.brokenLinks.push({ url: link, status: (error as Error).message.slice(0, 60) });
    }
  }
  // Light broken-link check of other internal navigation links (HEAD).
  const others = result.analysis.internalLinks
    .filter((l) => !candidates.includes(l) && !/\.(pdf|jpe?g|png|zip)$/i.test(l))
    .slice(0, opts.checkLinks ?? 6);
  for (const link of others) {
    try {
      if (result.fetchedVia) break; // the site blocks direct requests; HEAD checks would be noise
      const r = await safeFetch(link, { ...stripFallback(opts), method: "HEAD", timeoutMs: 6000 });
      if (r.status >= 400 && r.status !== 405)
        result.brokenLinks.push({ url: link, status: r.status });
    } catch {
      /* network errors on HEAD are not counted as broken */
    }
  }
  // De-duplicate contacts across pages, keeping the first source.
  const seen = new Set<string>();
  result.contacts = result.contacts.filter((c) => {
    const k = `${c.kind}:${c.value}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return result;
}
