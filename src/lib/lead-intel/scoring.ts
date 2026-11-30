/**
 * Transparent lead scoring (0–100). Each component returns a fraction 0–1 plus the reason,
 * multiplied by the configurable weight. Weak evidence or an unverified email caps the score
 * below the "moderate" band so such leads can never look like strong opportunities.
 */

export interface ScoringWeights {
  website_problems: number;
  business_suitability: number;
  activity_verification: number;
  contact_quality: number;
  redesign_opportunity: number;
  evidence_quality: number;
}

export const DEFAULT_WEIGHTS: ScoringWeights = {
  website_problems: 30,
  business_suitability: 20,
  activity_verification: 15,
  contact_quality: 15,
  redesign_opportunity: 10,
  evidence_quality: 10,
};

export interface ScoreInput {
  websiteStatus: string;
  issueCodes: string[];
  issueSeverities: string[];
  independence: "independent" | "chain" | "unknown";
  industryTargeted: boolean;
  activity: "operating" | "closed" | "unknown";
  activitySources: string[];
  email: { verified: boolean; confidence: number; sourceKind: string } | null;
  hasPhone: boolean;
  whatsappVerified: boolean;
  expectsBooking: boolean;
  lighthousePerformance: number | null;
  evidence: { claim: string; confidence: number; source_type: string }[];
  aiSuitability?: number | null;
}

export interface ScoreComponent {
  key: keyof ScoringWeights;
  label: string;
  weight: number;
  fraction: number;
  points: number;
  reason: string;
}

export interface ScoreResult {
  total: number;
  category: string;
  components: ScoreComponent[];
  caps: string[];
  explanation: string[];
}

const LABELS: Record<keyof ScoringWeights, string> = {
  website_problems: "Website problems",
  business_suitability: "Business suitability",
  activity_verification: "Business activity verification",
  contact_quality: "Contact information quality",
  redesign_opportunity: "Redesign opportunity",
  evidence_quality: "Evidence quality",
};

export function categoryFor(total: number) {
  if (total >= 90) return "Excellent opportunity";
  if (total >= 75) return "High potential";
  if (total >= 60) return "Moderate potential";
  return "Weak lead";
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

export function scoreLead(
  input: ScoreInput,
  weights: ScoringWeights = DEFAULT_WEIGHTS,
): ScoreResult {
  const comps: Omit<ScoreComponent, "weight" | "points" | "label">[] = [];

  // Website problems
  const sevCount = (s: string) => input.issueSeverities.filter((x) => x === s).length;
  const ws: Record<string, [number, string]> = {
    none: [1, "No website listed — the biggest opportunity"],
    free_subdomain: [0.95, "Site runs on a free builder subdomain"],
    broken: [0.9, "Website does not load"],
    http_only: [0.8, "Website has no working HTTPS"],
    outdated: [0.8, "Website shows several measured signs of being outdated"],
    needs_improvement: [
      clamp(0.35 + sevCount("high") * 0.15 + sevCount("medium") * 0.08),
      "Website has measurable usability or conversion problems",
    ],
    good: [0.1, "Website is in reasonable shape"],
    unknown: [0, "Website not inspected yet"],
  };
  const [wf, wr] = ws[input.websiteStatus] ?? ws["unknown"]!;
  comps.push({ key: "website_problems", fraction: wf, reason: wr });

  // Suitability
  const indep =
    input.independence === "independent" ? 1 : input.independence === "unknown" ? 0.6 : 0;
  let suit = (input.industryTargeted ? 0.5 : 0.25) + indep * 0.5;
  if (typeof input.aiSuitability === "number") suit = suit * 0.7 + clamp(input.aiSuitability) * 0.3;
  comps.push({
    key: "business_suitability",
    fraction: clamp(suit),
    reason: `${input.industryTargeted ? "Target industry" : "Outside the main target industries"}; ${input.independence === "independent" ? "independent business" : input.independence === "chain" ? "chain or franchise" : "independence not confirmed"}`,
  });

  // Activity
  const official = input.activitySources.some(
    (s) => s === "google_places" || s === "official_website",
  );
  const act =
    input.activity === "closed"
      ? 0
      : input.activity === "operating"
        ? official
          ? 1
          : 0.6
        : input.activitySources.length
          ? 0.4
          : 0.15;
  comps.push({
    key: "activity_verification",
    fraction: act,
    reason:
      input.activity === "closed"
        ? "Listed as closed"
        : input.activity === "operating"
          ? `Confirmed operating (${input.activitySources.join(", ") || "listing"})`
          : "Operating status not confirmed",
  });

  // Contact quality
  let contact = 0;
  const reasons: string[] = [];
  if (input.email?.verified) {
    contact += input.email.sourceKind === "official_website" ? 0.75 : 0.55;
    reasons.push(
      `verified email (${input.email.sourceKind === "official_website" ? "on official website" : "public listing"})`,
    );
  } else reasons.push("no verified email");
  if (input.hasPhone) {
    contact += 0.15;
    reasons.push("public phone");
  }
  if (input.whatsappVerified) {
    contact += 0.1;
    reasons.push("verified WhatsApp");
  }
  comps.push({ key: "contact_quality", fraction: clamp(contact), reason: reasons.join(", ") });

  // Redesign opportunity
  const opp: string[] = [];
  let of = 0;
  if (input.websiteStatus === "none") {
    of = 1;
    opp.push("full new website");
  } else {
    if (input.expectsBooking && input.issueCodes.includes("no_booking")) {
      of += 0.35;
      opp.push("online booking");
    }
    if (input.issueCodes.includes("not_mobile")) {
      of += 0.3;
      opp.push("mobile experience");
    }
    if (typeof input.lighthousePerformance === "number" && input.lighthousePerformance < 50) {
      of += 0.2;
      opp.push(`measured performance ${input.lighthousePerformance}/100`);
    }
    if (input.issueCodes.includes("contact_hard")) {
      of += 0.15;
      opp.push("contact options");
    }
    if (["free_subdomain", "outdated", "http_only", "broken"].includes(input.websiteStatus)) {
      of += 0.3;
      opp.push("modern rebuild");
    }
  }
  comps.push({
    key: "redesign_opportunity",
    fraction: clamp(of),
    reason: opp.length
      ? `Clear improvements: ${opp.join(", ")}`
      : "Few concrete improvements identified",
  });

  // Evidence quality
  const key = ["existence", "email", "website_issue", "website"];
  const relevant = input.evidence.filter((e) => key.includes(e.claim));
  const avg = relevant.length
    ? relevant.reduce((n, e) => n + e.confidence, 0) / relevant.length
    : 0;
  const diversity = new Set(input.evidence.map((e) => e.source_type)).size;
  const ev = clamp(avg * 0.75 + Math.min(diversity, 4) * 0.0625);
  comps.push({
    key: "evidence_quality",
    fraction: ev,
    reason: `${input.evidence.length} evidence record(s) from ${diversity} source type(s), average confidence ${Math.round(avg * 100)}%`,
  });

  const components: ScoreComponent[] = comps.map((c) => {
    const weight = Math.max(0, Number(weights[c.key]) || 0);
    return {
      ...c,
      label: LABELS[c.key],
      weight,
      points: Math.round(c.fraction * weight * 10) / 10,
    };
  });
  const weightSum = components.reduce((n, c) => n + c.weight, 0) || 1;
  let total = Math.round((components.reduce((n, c) => n + c.points, 0) / weightSum) * 100);
  const caps: string[] = [];
  if (ev < 0.4 && total > 59) {
    total = 59;
    caps.push("Capped at 59: evidence is too weak for a higher score");
  }
  if (!input.email?.verified && total > 59) {
    total = 59;
    caps.push("Capped at 59: no verified business email");
  }
  if (input.activity === "closed" || input.independence === "chain") {
    total = Math.min(total, 20);
    caps.push(
      input.activity === "closed"
        ? "Capped at 20: business appears closed"
        : "Capped at 20: chain or franchise",
    );
  }
  total = Math.max(0, Math.min(100, total));
  return {
    total,
    category: categoryFor(total),
    components,
    caps,
    explanation: [
      ...components.map((c) => `${c.label}: ${c.points}/${c.weight} — ${c.reason}`),
      ...caps,
    ],
  };
}
