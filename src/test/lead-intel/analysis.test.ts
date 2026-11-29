import { describe, expect, it } from "vitest";
import {
  analyzeHtml,
  detectPlatform,
  extractContacts,
  freeSubdomainPlatform,
  type Inspection,
} from "@/lib/lead-intel/server/inspect.server";
import { buildAudit } from "@/lib/lead-intel/server/audit.server";
import {
  dedupeKey,
  detectChain,
  normalizeName,
  rankEmails,
  verifyEmail,
} from "@/lib/lead-intel/server/verify.server";
import { parsePagespeed } from "@/lib/lead-intel/server/providers/pagespeed.server";

const OLD_SITE = `<html><head><title>Casa Velha</title><meta name="generator" content="WordPress 4.2"></head>
<body><center><font size=4>Bem-vindo</font></center>
<table><tr><td>a</td></tr></table><table></table><table></table><table></table><table></table><table></table>
<script src="/js/jquery-1.7.2.min.js"></script>
<img src="a.jpg"><img src="b.jpg"><img src="c.jpg" alt="Sala">
<p>Contacte-nos: reservas [at] casavelha.pt ou <a href="mailto:info@casavelha.pt">email</a></p>
<p>Tel: <a href="tel:+351 213 456 789">213 456 789</a></p>
<p>© 2015 Casa Velha. Todos os direitos reservados.</p>
<a href="/contactos">Contactos</a><a href="https://facebook.com/casavelha">FB</a></body></html>`;

const MODERN = `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Studio Nord — Hair salon in Copenhagen</title><meta name="description" content="Cuts and colour in Nørrebro.">
<script type="application/ld+json">{}</script></head><body><header><nav></nav></header><main><h1>Studio Nord</h1>
<a href="https://www.fresha.com/book/studio-nord">Book now</a><form><input type="email" name="email"></form>
<p>Write to hello@studionord.dk</p><p>WhatsApp: +45 12 34 56 78</p><a href="https://wa.me/4512345678">Chat</a>
<img src="a.jpg" alt="Salon"><p>© ${new Date().getFullYear()} Studio Nord</p></main></body></html>`;

const NOW = new Date(`${new Date().getFullYear()}-06-01`);

function inspection(html: string, url: string, extra: Partial<Inspection> = {}): Inspection {
  const analysis = analyzeHtml(html, url, NOW);
  return {
    requestedUrl: url,
    reachable: true,
    error: "",
    finalUrl: url,
    status: 200,
    https: url.startsWith("https"),
    httpsAvailable: url.startsWith("https"),
    chain: [{ url, status: 200 }],
    headers: {},
    elapsedMs: 800,
    bytes: html.length,
    platform: detectPlatform(html, {}),
    freeSubdomain: freeSubdomainPlatform(url),
    analysis,
    pages: [{ url, finalUrl: url, status: 200, elapsedMs: 800, bytes: html.length }],
    contacts: extractContacts(html, url),
    brokenLinks: [],
    ...extra,
  };
}

describe("website inspection", () => {
  it("measures outdated signals from real markup", () => {
    const a = analyzeHtml(OLD_SITE, "http://casavelha.pt/", NOW);
    expect(a.hasViewport).toBe(false);
    expect(a.copyrightYear).toBe(2015);
    expect(a.legacyMarkup).toEqual(
      expect.arrayContaining(["<font> tags", "<center> tags", "table-based layout"]),
    );
    expect(a.jqueryVersion).toBe("1.7.2");
    expect(a.imagesWithoutAlt).toBe(2);
    expect(a.internalLinks).toContain("http://casavelha.pt/contactos");
  });

  it("extracts published contacts, including obfuscated emails", () => {
    const c = extractContacts(OLD_SITE, "http://casavelha.pt/");
    const emails = c.filter((x) => x.kind === "email").map((x) => x.value);
    expect(emails).toEqual(expect.arrayContaining(["info@casavelha.pt", "reservas@casavelha.pt"]));
    expect(c.find((x) => x.kind === "phone")?.value).toBe("+351213456789");
  });

  it("only treats explicitly labelled numbers as WhatsApp", () => {
    const old = extractContacts(OLD_SITE, "http://casavelha.pt/");
    expect(old.some((x) => x.kind === "whatsapp")).toBe(false); // a phone number is not WhatsApp
    const modern = extractContacts(MODERN, "https://studionord.dk/");
    const wa = modern.filter((x) => x.kind === "whatsapp");
    expect(wa.length).toBeGreaterThanOrEqual(1);
    expect(wa[0]!.value).toBe("+4512345678");
    expect(wa[0]!.explicit).toBe(true);
  });

  it("ignores placeholder and asset-like addresses", () => {
    const c = extractContacts(
      `<p>you@example.com logo@2x.png info@wixpress.com</p>`,
      "https://a.pt/",
    );
    expect(c.filter((x) => x.kind === "email")).toHaveLength(0);
  });

  it("detects free builder subdomains and platforms", () => {
    expect(freeSubdomainPlatform("https://mariasflowers.wixsite.com/home")).toMatch(/Wix/);
    expect(freeSubdomainPlatform("https://sites.google.com/view/barbearia")).toBe("Google Sites");
    expect(freeSubdomainPlatform("https://cafe.jimdosite.com")).toMatch(/Jimdo/);
    expect(freeSubdomainPlatform("https://cafe.pt")).toBeNull();
    expect(detectPlatform(OLD_SITE, {})).toMatch(/WordPress/);
  });
});

describe("website audit", () => {
  it("never invents scores for businesses without a website", () => {
    const a = buildAudit(null, null, {
      websiteUrl: "",
      socialOnly: false,
      expectsBooking: true,
      now: NOW,
    });
    expect(a.websiteStatus).toBe("none");
    expect(a.overallScore).toBeNull();
    expect(a.status).toBe("no_website");
  });

  it("classifies an old HTTP site as http_only with evidence for each issue", () => {
    const a = buildAudit(inspection(OLD_SITE, "http://casavelha.pt/"), null, {
      websiteUrl: "http://casavelha.pt/",
      socialOnly: false,
      expectsBooking: true,
      now: NOW,
    });
    expect(a.websiteStatus).toBe("http_only");
    const codes = a.issues.map((i) => i.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        "http_only",
        "not_mobile",
        "outdated_copyright",
        "legacy_markup",
        "no_booking",
      ]),
    );
    for (const i of a.issues) {
      expect(i.evidence.length).toBeGreaterThan(5);
      expect(i.evidence_url).toMatch(/^https?:/);
    }
    expect(a.metrics["lighthouse"]).toBeUndefined();
  });

  it("marks outdated HTTPS sites as outdated", () => {
    const html = OLD_SITE;
    const a = buildAudit(inspection(html, "https://casavelha.pt/"), null, {
      websiteUrl: "https://casavelha.pt/",
      socialOnly: false,
      expectsBooking: false,
      now: NOW,
    });
    expect(a.websiteStatus).toBe("outdated");
  });

  it("recognises a healthy modern site", () => {
    const a = buildAudit(inspection(MODERN, "https://studionord.dk/"), null, {
      websiteUrl: "https://studionord.dk/",
      socialOnly: false,
      expectsBooking: true,
      now: NOW,
    });
    expect(a.websiteStatus).toBe("good");
    expect(a.issues.find((i) => i.code === "no_booking")).toBeUndefined();
  });

  it("reports broken sites and free subdomains", () => {
    const broken = buildAudit(
      {
        ...inspection(MODERN, "https://x.pt/"),
        reachable: false,
        analysis: null,
        status: 503,
        error: "HTTP 503",
      },
      null,
      { websiteUrl: "https://x.pt/", socialOnly: false, expectsBooking: false, now: NOW },
    );
    expect(broken.websiteStatus).toBe("broken");
    const wix = buildAudit(inspection(MODERN, "https://studio.wixsite.com/nord"), null, {
      websiteUrl: "https://studio.wixsite.com/nord",
      socialOnly: false,
      expectsBooking: false,
      now: NOW,
    });
    expect(wix.websiteStatus).toBe("free_subdomain");
  });

  it("uses Lighthouse only when PageSpeed actually measured it", () => {
    const lh = parsePagespeed(
      {
        lighthouseResult: {
          fetchTime: "2026-11-01T10:00:00Z",
          categories: { performance: { score: 0.23 }, accessibility: { score: 0.8 } },
          audits: { "largest-contentful-paint": { numericValue: 7400, displayValue: "7.4 s" } },
        },
      },
      "mobile",
    );
    expect(lh.scores["performance"]).toBe(23);
    expect(lh.field).toBeNull();
    const a = buildAudit(inspection(MODERN, "https://studionord.dk/"), lh, {
      websiteUrl: "https://studionord.dk/",
      socialOnly: false,
      expectsBooking: true,
      now: NOW,
    });
    const issue = a.issues.find((i) => i.code === "lighthouse_performance");
    expect(issue?.severity).toBe("high");
    expect(issue?.evidence).toContain("PageSpeed Insights");
  });
});

describe("email verification", () => {
  const mx = async (d: string) =>
    d === "casavelha.pt"
      ? { mx: ["mx.casavelha.pt"], a: true }
      : d === "nomail.pt"
        ? { mx: [], a: false }
        : { mx: ["mx.gmail.com"], a: true };
  it("verifies addresses published on the official website with MX", async () => {
    const r = await verifyEmail("Info@CasaVelha.pt", {
      websiteDomain: "casavelha.pt",
      sourceKind: "official_website",
      resolver: mx,
    });
    expect(r.verified).toBe(true);
    expect(r.email).toBe("info@casavelha.pt");
    expect(r.confidence).toBeGreaterThanOrEqual(0.9);
  });
  it("rejects addresses without a public source, MX, or with disposable domains", async () => {
    expect(
      (
        await verifyEmail("info@casavelha.pt", {
          websiteDomain: "",
          sourceKind: "none",
          resolver: mx,
        })
      ).verified,
    ).toBe(false);
    expect(
      (
        await verifyEmail("info@nomail.pt", {
          websiteDomain: "",
          sourceKind: "listing",
          resolver: mx,
        })
      ).verified,
    ).toBe(false);
    expect(
      (
        await verifyEmail("a@mailinator.com", {
          websiteDomain: "",
          sourceKind: "listing",
          resolver: mx,
        })
      ).verified,
    ).toBe(false);
    expect(
      (
        await verifyEmail("not-an-email", {
          websiteDomain: "",
          sourceKind: "listing",
          resolver: mx,
        })
      ).verified,
    ).toBe(false);
  });
  it("ranks same-domain role inboxes first", () => {
    expect(
      rankEmails(["owner@gmail.com", "info@casavelha.pt", "joao@casavelha.pt"], "casavelha.pt")[0],
    ).toBe("info@casavelha.pt");
  });
});

describe("chains and duplicates", () => {
  it("detects chains by brand tag, known names and repeated names", () => {
    expect(detectChain("Starbucks Chiado", "").chain).toBe(true);
    expect(detectChain("Café Aurora", "Q123").chain).toBe(true);
    expect(detectChain("Barbearia do Zé", "", 4).chain).toBe(true);
    expect(detectChain("Barbearia do Zé", "", 1).chain).toBe(false);
  });
  it("builds stable duplicate keys", () => {
    const a = dedupeKey({
      name: "Casa Velha",
      city: "Lisboa",
      countryCode: "PT",
      websiteDomain: "casavelha.pt",
      phone: "",
    });
    const b = dedupeKey({
      name: "Restaurante Casa Velha",
      city: "Lisboa",
      countryCode: "PT",
      websiteDomain: "casavelha.pt",
      phone: "+351 1",
    });
    expect(a).toBe(b);
    const n1 = dedupeKey({
      name: "The Old Barber",
      city: "Dublin",
      countryCode: "IE",
      websiteDomain: "",
      phone: "",
    });
    const n2 = dedupeKey({
      name: "Old Barber",
      city: "dublin",
      countryCode: "ie",
      websiteDomain: "",
      phone: "",
    });
    expect(n1).toBe(n2);
    const p = dedupeKey({
      name: "X",
      city: "Y",
      countryCode: "PT",
      websiteDomain: "x.wixsite.com",
      phone: "+351 912 345 678",
    });
    expect(p).toBe("p:912345678");
    expect(normalizeName("Ristorante Da Mario & Figli")).toBe("mario and figli");
  });
});
