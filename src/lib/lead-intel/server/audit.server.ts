/**
 * Turns a real inspection (and, when measured, PageSpeed/Lighthouse data) into an audit:
 * a website status, a list of issues each backed by evidence, and an overall quality score.
 * Lighthouse numbers appear only if the PageSpeed API actually returned them.
 */
import type { Inspection } from "./inspect.server";
import type { Lighthouse } from "./providers/pagespeed.server";

export type Severity = "high" | "medium" | "low";

export interface AuditIssue {
  code: string;
  severity: Severity;
  title: string;
  evidence: string;
  evidence_url: string;
  impact: string;
  recommendation: string;
}

export type WebsiteStatus =
  "none" | "free_subdomain" | "http_only" | "broken" | "outdated" | "needs_improvement" | "good";

export interface AuditResult {
  status: "completed" | "failed" | "no_website";
  websiteStatus: WebsiteStatus;
  overallScore: number | null;
  issues: AuditIssue[];
  metrics: Record<string, unknown>;
  outdatedSignals: string[];
}

const PENALTY: Record<Severity, number> = { high: 18, medium: 9, low: 4 };

export function buildAudit(
  insp: Inspection | null,
  lighthouse: Lighthouse | null,
  ctx: { websiteUrl: string; socialOnly: boolean; expectsBooking: boolean; now?: Date },
): AuditResult {
  const now = ctx.now ?? new Date();
  const issues: AuditIssue[] = [];
  const add = (i: AuditIssue) => issues.push(i);

  if (!ctx.websiteUrl || ctx.socialOnly || !insp) {
    add({
      code: "no_website",
      severity: "high",
      title: ctx.socialOnly
        ? "Only a social media page is listed as the website"
        : "No website listed",
      evidence: ctx.socialOnly
        ? `The listing links to ${ctx.websiteUrl} instead of an independent website.`
        : "No website address appears in the public business listing that was checked.",
      evidence_url: ctx.websiteUrl,
      impact:
        "Customers searching for the business cannot find opening hours, menus/services or a way to book outside third-party platforms.",
      recommendation:
        "A fast, mobile-first website on its own domain with clear contact and booking/enquiry options.",
    });
    return {
      status: "no_website",
      websiteStatus: "none",
      overallScore: null,
      issues,
      metrics: {},
      outdatedSignals: [],
    };
  }

  const url = insp.finalUrl || insp.requestedUrl;
  const metrics: Record<string, unknown> = {
    http_status: insp.status,
    // Timing through a scraping proxy is not the site's own speed, so it is not reported.
    response_ms: insp.fetchedVia ? null : insp.elapsedMs,
    ...(insp.fetchedVia
      ? { fetched_via: insp.fetchedVia, direct_error: insp.directError ?? "" }
      : {}),
    html_bytes: insp.bytes,
    https: insp.https,
    https_available: insp.httpsAvailable,
    platform: insp.platform,
    pages_checked: insp.pages.length,
    broken_links: insp.brokenLinks.length,
  };

  if (!insp.reachable || !insp.analysis) {
    add({
      code: "broken",
      severity: "high",
      title: "Website does not load",
      evidence: insp.error || `HTTP ${insp.status}`,
      evidence_url: insp.requestedUrl,
      impact:
        "Visitors who click the website link from Google or social media reach an error instead of the business.",
      recommendation: "Restore or rebuild the site and monitor uptime.",
    });
    return {
      status: "completed",
      websiteStatus: "broken",
      overallScore: 0,
      issues,
      metrics,
      outdatedSignals: [],
    };
  }

  const a = insp.analysis;
  Object.assign(metrics, {
    title: a.title,
    title_length: a.title.length,
    meta_description_length: a.metaDescription.length,
    viewport: a.hasViewport,
    h1_count: a.h1Count,
    images: a.imageCount,
    images_without_alt: a.imagesWithoutAlt,
    scripts: a.scriptCount,
    forms: a.formCount,
    contact_form: a.hasContactForm,
    booking: a.hasBooking,
    structured_data: a.hasStructuredData,
    open_graph: a.hasOpenGraph,
    copyright_year: a.copyrightYear,
    jquery: a.jqueryVersion,
    mixed_content: a.mixedContent,
    word_count: a.wordCount,
    lang: a.lang,
  });

  if (insp.freeSubdomain)
    add({
      code: "free_subdomain",
      severity: "high",
      title: `Website runs on a free subdomain (${insp.freeSubdomain})`,
      evidence: `The site is served from ${new URL(url).hostname}.`,
      evidence_url: url,
      impact:
        "A builder subdomain looks less trustworthy, is harder to remember and usually shows platform branding or ads.",
      recommendation: "Move to the business's own domain with a professional design.",
    });
  if (!insp.https)
    add({
      code: "http_only",
      severity: "high",
      title: insp.httpsAvailable ? "Site does not redirect to HTTPS" : "No HTTPS",
      evidence: `The page was served over ${new URL(url).protocol.replace(":", "").toUpperCase()}${insp.httpsAvailable === false ? " and https:// does not work" : ""}.`,
      evidence_url: url,
      impact:
        "Browsers label the site “Not secure”, which deters visitors and hurts search visibility.",
      recommendation: "Serve the site over HTTPS with automatic redirects.",
    });
  if (a.closedNotice)
    add({
      code: "closed_notice",
      severity: "low",
      title: "Website mentions a closure",
      evidence: `Text found: “${a.closedNotice}”.`,
      evidence_url: url,
      impact: "The business may no longer be operating; verify before contacting.",
      recommendation: "Confirm the business is open.",
    });
  const outdated: string[] = [];
  if (a.copyrightYear && a.copyrightYear <= now.getFullYear() - 3) {
    outdated.push(`copyright ${a.copyrightYear}`);
    add({
      code: "outdated_copyright",
      severity: "medium",
      title: `Copyright notice last updated ${a.copyrightYear}`,
      evidence: a.copyrightExcerpt
        ? `Footer text: “${a.copyrightExcerpt.slice(0, 120)}”`
        : `Copyright year ${a.copyrightYear}.`,
      evidence_url: url,
      impact: "Signals to visitors that the site is not maintained.",
      recommendation: "Refresh content and keep the footer current.",
    });
  }
  if (!a.hasViewport) {
    outdated.push("no mobile viewport");
    add({
      code: "not_mobile",
      severity: "high",
      title: "Not set up for mobile screens",
      evidence: "The page has no responsive viewport meta tag (width=device-width).",
      evidence_url: url,
      impact: "Most local searches happen on phones; the page renders zoomed-out and hard to use.",
      recommendation: "A responsive, mobile-first layout.",
    });
  }
  if (a.legacyMarkup.length) {
    outdated.push(...a.legacyMarkup);
    add({
      code: "legacy_markup",
      severity: "medium",
      title: "Uses outdated web technology",
      evidence: `Found: ${a.legacyMarkup.join(", ")}.`,
      evidence_url: url,
      impact: "Older techniques break on modern devices and are hard to maintain.",
      recommendation: "Rebuild with modern, accessible HTML and CSS.",
    });
  }
  if (a.jqueryVersion && Number(a.jqueryVersion.split(".")[0]) < 2) {
    outdated.push(`jQuery ${a.jqueryVersion}`);
    add({
      code: "old_jquery",
      severity: "low",
      title: `Loads jQuery ${a.jqueryVersion}`,
      evidence: `Script reference to jQuery ${a.jqueryVersion} in the page source.`,
      evidence_url: url,
      impact: "Very old library versions have known security issues.",
      recommendation: "Remove or update legacy scripts.",
    });
  }
  if (a.mixedContent > 0)
    add({
      code: "mixed_content",
      severity: "low",
      title: "Loads insecure (http://) resources",
      evidence: `${a.mixedContent} image/script/style references use http:// on an https page.`,
      evidence_url: url,
      impact: "Browsers may block these files or show security warnings.",
      recommendation: "Serve every asset over HTTPS.",
    });
  if (ctx.expectsBooking && !a.hasBooking)
    add({
      code: "no_booking",
      severity: "medium",
      title: "No online booking or reservation option found",
      evidence: `No booking widget, booking-platform link or booking call-to-action was found on ${insp.pages.length} page(s) checked.`,
      evidence_url: url,
      impact: "Customers who want to book outside opening hours have to call or go elsewhere.",
      recommendation: "Add online booking or an enquiry form connected to the business's calendar.",
    });
  if (!a.hasContactForm && !a.mailtoLinks.length && !a.telLinks.length)
    add({
      code: "contact_hard",
      severity: "medium",
      title: "No clickable contact option on the homepage",
      evidence: "No contact form, mailto: or tel: link was found on the homepage.",
      evidence_url: url,
      impact: "Visitors on mobile cannot tap to call or email.",
      recommendation: "Add tap-to-call, email and a short enquiry form.",
    });
  if (!a.title || a.title.length < 10 || !a.metaDescription)
    add({
      code: "seo_basics",
      severity: "low",
      title: "Missing search basics",
      evidence: `Title: ${a.title ? `“${a.title.slice(0, 60)}”` : "missing"}; meta description: ${a.metaDescription ? "present" : "missing"}.`,
      evidence_url: url,
      impact: "Search results show a poor or auto-generated snippet.",
      recommendation: "Write a descriptive title and meta description for each page.",
    });
  if (a.h1Count === 0)
    add({
      code: "no_h1",
      severity: "low",
      title: "No main heading (H1)",
      evidence: "The homepage has no <h1> element.",
      evidence_url: url,
      impact: "Search engines and screen readers cannot tell what the page is about.",
      recommendation: "Use one clear H1 per page.",
    });
  if (a.imageCount >= 3 && a.imagesWithoutAlt / a.imageCount > 0.5)
    add({
      code: "alt_text",
      severity: "low",
      title: "Most images have no alternative text",
      evidence: `${a.imagesWithoutAlt} of ${a.imageCount} images have no alt attribute.`,
      evidence_url: url,
      impact: "An accessibility barrier and a missed search signal.",
      recommendation: "Describe meaningful images with alt text.",
    });
  if (insp.brokenLinks.length)
    add({
      code: "broken_links",
      severity: insp.brokenLinks.length >= 3 ? "medium" : "low",
      title: `${insp.brokenLinks.length} broken internal link(s)`,
      evidence: insp.brokenLinks
        .slice(0, 3)
        .map((b) => `${b.url} → ${b.status}`)
        .join("; "),
      evidence_url: insp.brokenLinks[0]!.url,
      impact: "Visitors hit dead ends in the navigation.",
      recommendation: "Fix or remove broken links.",
    });
  if (!insp.fetchedVia && insp.elapsedMs > 4000)
    add({
      code: "slow_response",
      severity: "medium",
      title: "Slow server response",
      evidence: `The homepage took ${(insp.elapsedMs / 1000).toFixed(1)} s to download from our audit server (single measurement).`,
      evidence_url: url,
      impact: "Slow pages lose visitors, especially on mobile data.",
      recommendation: "Faster hosting, caching and lighter pages.",
    });

  if (lighthouse) {
    const perf = lighthouse.scores["performance"];
    metrics["lighthouse"] = lighthouse.scores;
    if (typeof perf === "number" && perf < 50)
      add({
        code: "lighthouse_performance",
        severity: perf < 30 ? "high" : "medium",
        title: `Lighthouse ${lighthouse.strategy} performance score ${perf}/100`,
        evidence: `Measured by Google PageSpeed Insights on ${lighthouse.measured_at.slice(0, 10)}. LCP ${lighthouse.lab["largest-contentful-paint"]?.display ?? "n/a"}, TBT ${lighthouse.lab["total-blocking-time"]?.display ?? "n/a"}, CLS ${lighthouse.lab["cumulative-layout-shift"]?.display ?? "n/a"}.`,
        evidence_url: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}`,
        impact: "Slow loading on phones directly reduces enquiries and bookings.",
        recommendation: "Optimise images, remove unused scripts, use modern hosting.",
      });
    const acc = lighthouse.scores["accessibility"];
    if (typeof acc === "number" && acc < 70)
      add({
        code: "lighthouse_accessibility",
        severity: "low",
        title: `Lighthouse accessibility score ${acc}/100`,
        evidence: `Measured by Google PageSpeed Insights on ${lighthouse.measured_at.slice(0, 10)}.`,
        evidence_url: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url)}`,
        impact: "Some visitors cannot use the site comfortably.",
        recommendation: "Fix contrast, labels and keyboard navigation.",
      });
  }

  const penalty = issues.reduce((n, i) => n + PENALTY[i.severity], 0);
  let overall = Math.max(5, 100 - penalty);
  const perf = lighthouse?.scores["performance"];
  if (typeof perf === "number") overall = Math.round(overall * 0.7 + perf * 0.3);

  const serious = issues.filter((i) => i.severity !== "low").length;
  const websiteStatus: WebsiteStatus = insp.freeSubdomain
    ? "free_subdomain"
    : !insp.https
      ? "http_only"
      : outdated.length >= 2 ||
          (a.copyrightYear !== null && a.copyrightYear <= now.getFullYear() - 5)
        ? "outdated"
        : serious >= 2 || overall < 65
          ? "needs_improvement"
          : "good";
  return {
    status: "completed",
    websiteStatus,
    overallScore: Math.min(100, overall),
    issues,
    metrics,
    outdatedSignals: outdated,
  };
}
