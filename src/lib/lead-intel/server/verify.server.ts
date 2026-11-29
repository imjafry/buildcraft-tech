/**
 * Email verification, chain detection and duplicate keys.
 *
 * Email "verified" means all of: valid syntax, not a disposable/placeholder domain, the domain
 * publishes MX (or A) records, and the address was found on a public source we recorded (the
 * business's own website, or a public business listing). No SMTP probing is done — it is
 * unreliable and frowned upon by mail providers.
 */

export type MxResolver = (domain: string) => Promise<{ mx: string[]; a: boolean }>;

export const dohMx: MxResolver = async (domain) => {
  const q = async (type: string) => {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`,
      {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!res.ok) return [] as { type: number; data: string }[];
    const json = (await res.json()) as { Answer?: { type: number; data: string }[] };
    return json.Answer ?? [];
  };
  const mx = (await q("MX"))
    .filter((a) => a.type === 15)
    .map((a) => a.data.split(" ").pop()!.replace(/\.$/, ""));
  const a = mx.length ? true : (await q("A")).some((r) => r.type === 1);
  return { mx, a };
};

const DISPOSABLE = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "10minutemail.com",
  "tempmail.com",
  "yopmail.com",
  "trashmail.com",
  "sharklasers.com",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "temp-mail.org",
  "fakeinbox.com",
]);
const PLACEHOLDER = /^(example|test|domain|email|yourdomain|yoursite|mysite|site)\./i;
const FREEMAIL = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "yahoo.com",
  "yahoo.es",
  "yahoo.fr",
  "icloud.com",
  "me.com",
  "gmx.de",
  "gmx.net",
  "web.de",
  "t-online.de",
  "orange.fr",
  "free.fr",
  "libero.it",
  "sapo.pt",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "wp.pl",
  "o2.pl",
  "seznam.cz",
  "mail.ru",
]);

export interface EmailCheck {
  email: string;
  syntax: boolean;
  disposable: boolean;
  mx: string[];
  domainAccepts: boolean;
  freemail: boolean;
  matchesWebsite: boolean;
  sourceKind: "official_website" | "listing" | "none";
  verified: boolean;
  confidence: number;
  reasons: string[];
}

export async function verifyEmail(
  email: string,
  ctx: {
    websiteDomain: string;
    sourceKind: "official_website" | "listing" | "none";
    resolver?: MxResolver;
  },
): Promise<EmailCheck> {
  const e = email.trim().toLowerCase();
  const reasons: string[] = [];
  const syntax =
    /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,24}$/.test(e) && e.length <= 254;
  const domain = e.split("@")[1] ?? "";
  const disposable = DISPOSABLE.has(domain) || PLACEHOLDER.test(domain);
  let mx: string[] = [];
  let domainAccepts = false;
  if (syntax && !disposable) {
    try {
      const r = await (ctx.resolver ?? dohMx)(domain);
      mx = r.mx;
      domainAccepts = r.mx.length > 0 || r.a;
    } catch {
      reasons.push("DNS lookup failed");
    }
  }
  const freemail = FREEMAIL.has(domain);
  const site = ctx.websiteDomain.replace(/^www\./, "");
  const matchesWebsite =
    Boolean(site) &&
    (domain === site || domain.endsWith(`.${site}`) || site.endsWith(`.${domain}`));
  if (!syntax) reasons.push("Invalid address format");
  if (disposable) reasons.push("Disposable or placeholder domain");
  if (syntax && !disposable && !domainAccepts) reasons.push("Domain has no mail (MX) records");
  if (ctx.sourceKind === "none") reasons.push("Not found on any public source");
  const verified = syntax && !disposable && domainAccepts && ctx.sourceKind !== "none";
  let confidence = 0;
  if (verified) {
    confidence = ctx.sourceKind === "official_website" ? 0.9 : 0.7;
    if (matchesWebsite) confidence += 0.08;
    if (mx.length) confidence += 0.02;
  }
  return {
    email: e,
    syntax,
    disposable,
    mx,
    domainAccepts,
    freemail,
    matchesWebsite,
    sourceKind: ctx.sourceKind,
    verified,
    confidence: Math.min(1, Math.round(confidence * 1000) / 1000),
    reasons,
  };
}

/** Picks the best email: same domain as website first, then generic role inboxes, then others. */
export function rankEmails(emails: string[], websiteDomain: string) {
  const site = websiteDomain.replace(/^www\./, "");
  const roleScore = (e: string) =>
    /^(info|hello|hola|ola|contact|kontakt|contacto|reservas|reservations|booking|office|mail|studio)@/.test(
      e,
    )
      ? 1
      : 0;
  return [...new Set(emails)].sort((a, b) => {
    const da = a.endsWith(`@${site}`) ? 1 : 0;
    const db = b.endsWith(`@${site}`) ? 1 : 0;
    if (da !== db) return db - da;
    return roleScore(b) - roleScore(a);
  });
}

// --------------------------------------------------------------- chains & franchises
const CHAINS = [
  "mcdonald",
  "burger king",
  "kfc",
  "subway",
  "starbucks",
  "costa coffee",
  "domino",
  "pizza hut",
  "telepizza",
  "five guys",
  "nando's",
  "pret a manger",
  "tim hortons",
  "dunkin",
  "vapiano",
  "wagamama",
  "itsu",
  "wok to walk",
  "ikea",
  "zara",
  "h&m",
  "primark",
  "lidl",
  "aldi",
  "carrefour",
  "spar",
  "tesco",
  "sainsbury",
  "mercadona",
  "rewe",
  "edeka",
  "ibis",
  "novotel",
  "mercure",
  "holiday inn",
  "hilton",
  "marriott",
  "radisson",
  "premier inn",
  "travelodge",
  "nh hotel",
  "b&b hotel",
  "accor",
  "best western",
  "motel one",
  "meininger",
  "a&o hostel",
  "generator hostel",
  "dentalpro",
  "vitaldent",
  "specsavers",
  "fitness first",
  "basic-fit",
  "mcfit",
  "anytime fitness",
  "pure gym",
  "puregym",
  "the gym group",
  "snap fitness",
  "jean louis david",
  "toni & guy",
  "toni&guy",
  "franck provost",
  "dessange",
  "supercuts",
  "interflora",
  "midas",
  "speedy",
  "norauto",
  "feu vert",
  "kwik fit",
  "euromaster",
  "carglass",
  "pit stop",
  "ats euromaster",
  "goiko",
  "100 montaditos",
  "la tagliatella",
  "foster's hollywood",
  "rodilla",
];

const normalizeForChain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");

export function detectChain(
  name: string,
  brand: string,
  sameNameCount = 0,
): { chain: boolean; reason: string } {
  if (brand) return { chain: true, reason: `Listed with a brand (${brand.slice(0, 60)})` };
  const n = normalizeForChain(name);
  const hit = CHAINS.find((c) =>
    new RegExp(`(^|[^a-z])${c.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")}([^a-z]|$)`).test(n),
  );
  if (hit) return { chain: true, reason: `Name matches the chain or franchise “${hit}”` };
  if (sameNameCount >= 3)
    return { chain: true, reason: `${sameNameCount} locations share this name` };
  return { chain: false, reason: "" };
}

// --------------------------------------------------------------- duplicates
export function normalizeName(name: string) {
  return normalizeForChain(name)
    .replace(/&/g, " and ")
    .replace(
      /\b(the|el|la|le|les|il|lo|der|die|das|de|do|da|o|a|restaurant|restaurante|ristorante|cafe|caffe|bar|hotel|ltd|lda|sl|sa|gmbh|srl|bv)\b/g,
      " ",
    )
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function dedupeKey(p: {
  name: string;
  city: string;
  countryCode: string;
  websiteDomain: string;
  phone: string;
}) {
  if (
    p.websiteDomain &&
    !/(facebook|instagram|google|wixsite|weebly|jimdo|business\.site|linktr)/.test(p.websiteDomain)
  )
    return `d:${p.websiteDomain}`;
  const digits = p.phone.replace(/\D/g, "");
  if (digits.length >= 8) return `p:${digits.slice(-9)}`;
  return `n:${p.countryCode.toLowerCase()}:${normalizeName(p.city)}:${normalizeName(p.name)}`;
}
