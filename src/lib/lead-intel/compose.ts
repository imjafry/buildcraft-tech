/**
 * Outreach message assembly and validation. The AI writes only the business-specific parts
 * (opening observation, why it matters, closing question). Mandatory content — founder
 * introduction, links, the 24-hour offer, pricing, sign-off and opt-out — is inserted verbatim
 * from settings so it can never be paraphrased away or hallucinated. Shared by server and UI.
 */

export interface Identity {
  founder: string;
  agency: string;
  site_url: string;
  upwork_url: string;
  founder_intro: string;
  postal_address: string;
}

export interface PriceBand {
  currency: string;
  min: number;
  max: number;
}

export interface Pricing {
  europe: PriceBand;
  other: PriceBand;
}

export const DEFAULT_IDENTITY: Identity = {
  founder: "Jafry",
  agency: "BuildCraft",
  site_url: "https://buildcraft.tech",
  upwork_url: "https://www.upwork.com/freelancers/~01d69a42b78b6bb20f",
  founder_intro:
    "I'm Jafry, founder of BuildCraft. We're a growing, founder-led web development startup, backed by my 7+ years of experience working with international clients through freelancing platforms and on-site roles.",
  postal_address: "",
};

export const DEFAULT_PRICING: Pricing = {
  europe: { currency: "EUR", min: 800, max: 1200 },
  other: { currency: "USD", min: 1000, max: 1500 },
};

const SYMBOL: Record<string, string> = { EUR: "€", USD: "$", GBP: "£", CHF: "CHF " };

export function priceRange(band: PriceBand) {
  const sym = SYMBOL[band.currency] ?? `${band.currency} `;
  const f = (n: number) => n.toLocaleString("en-US");
  return band.currency === "USD"
    ? `${sym}${f(band.min)}–${sym}${f(band.max)} USD`
    : `${sym}${f(band.min)}–${sym}${f(band.max)}`;
}

export function offerParagraph(band: PriceBand) {
  return [
    "I'd like to offer you the BuildCraft 24-Hour Redesign Challenge: I'll create a new website design concept for you within 24 hours. The concept is free to review, with no commitment.",
    `If you like it, I can deliver the complete website within 2 days — including the functionality, database and integrations appropriate to the agreed scope. Projects like this are typically ${priceRange(band)}, and I'll confirm scope and timeline with you before committing to anything.`,
  ].join("\n\n");
}

export function linksBlock(id: Identity) {
  return `You can see my work and client reviews here:\nUpwork: ${id.upwork_url}\nAgency: ${id.site_url}`;
}

export function signature(id: Identity) {
  return `${id.founder}\nFounder, ${id.agency}\n${id.site_url}`;
}

export function optOutLine(unsubscribeUrl: string) {
  return unsubscribeUrl
    ? `If you'd prefer not to hear from me again, reply "no thanks" or use this link and I won't contact you again: ${unsubscribeUrl}`
    : `If you'd prefer not to hear from me again, just reply "no thanks" and I won't contact you again.`;
}

export interface GeneratedParts {
  subject: string;
  greeting: string;
  opening: string;
  value: string;
  question: string;
}

export function assembleEmail(
  parts: GeneratedParts,
  id: Identity,
  band: PriceBand,
  unsubscribeUrl: string,
) {
  const body = [
    parts.greeting.trim(),
    parts.opening.trim(),
    id.founder_intro.trim(),
    parts.value.trim(),
    offerParagraph(band),
    linksBlock(id),
    parts.question.trim(),
    `Best regards,\n${signature(id)}`,
    [optOutLine(unsubscribeUrl), id.postal_address ? id.postal_address : ""]
      .filter(Boolean)
      .join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject: parts.subject.trim(), body };
}

export interface FollowupParts {
  greeting: string;
  body: string;
  question: string;
}

export function assembleFollowup(parts: FollowupParts, id: Identity, unsubscribeUrl: string) {
  return [
    parts.greeting.trim(),
    parts.body.trim(),
    parts.question.trim(),
    `Best,\n${signature(id)}`,
    optOutLine(unsubscribeUrl),
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function assembleWhatsApp(
  text: { opening: string; question: string },
  id: Identity,
  band: PriceBand,
) {
  return [
    text.opening.trim(),
    `${id.founder_intro.trim()}`,
    `I'd like to offer you our 24-Hour Redesign Challenge: a free website design concept within 24 hours, no commitment. If you like it, I can deliver the full website within 2 days (typically ${priceRange(band)}, scope confirmed first).`,
    `Upwork: ${id.upwork_url}\nBuildCraft: ${id.site_url}`,
    text.question.trim(),
    `— ${id.founder}, ${id.agency}`,
  ].join("\n\n");
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

const NO_WEBSITE_CLAIM =
  /\b(don'?t|do not|doesn'?t|does not)\s+(yet\s+)?have\s+(a|any)\s+(web)?site\b|\bno website\b|\bwithout a website\b/i;
const HYPE =
  /\b(revolutionary|game[- ]changer|skyrocket|10x|guaranteed|unbeatable|world[- ]class|cutting[- ]edge|synergy|leverage our)\b/i;

export function validateEmail(
  msg: { subject: string; body: string; kind: string },
  ctx: { id: Identity; band: PriceBand; websiteStatus: string; businessName: string },
): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const b = msg.body;
  if (!msg.subject.trim()) errors.push("Subject is empty.");
  if (msg.subject.length > 120) errors.push("Subject is longer than 120 characters.");
  if (/\[[^\]]*(name|business|city|type)[^\]]*\]|\{\{|\}\}|<[A-Z_ ]+>/i.test(b + msg.subject))
    errors.push("Contains an unfilled placeholder.");
  const initial = msg.kind === "initial";
  if (initial) {
    if (!b.includes(ctx.id.founder_intro.trim()))
      errors.push("Missing the required founder introduction.");
    if (!b.includes(ctx.id.upwork_url)) errors.push("Missing the Upwork link.");
    if (!b.includes(ctx.id.site_url)) errors.push("Missing the BuildCraft link.");
    if (!/24-Hour Redesign Challenge/.test(b))
      errors.push("Missing the 24-Hour Redesign Challenge offer.");
    if (!b.includes(priceRange(ctx.band))) errors.push("Missing the configured price range.");
    if (!b.includes(`Founder, ${ctx.id.agency}`)) errors.push("Missing the sign-off.");
    if (ctx.businessName && !b.toLowerCase().includes(ctx.businessName.toLowerCase().slice(0, 24)))
      warnings.push("The business name does not appear in the email.");
  }
  if (!/won't contact you again|no thanks/i.test(b)) errors.push("Missing the opt-out line.");
  if (ctx.websiteStatus !== "none" && NO_WEBSITE_CLAIM.test(b))
    errors.push("Claims the business has no website, but a website was found.");
  if (ctx.websiteStatus === "none" && /\b(you|your) (do not|don'?t) have a website\b/i.test(b))
    warnings.push("Says the business has no website; we only verified that none is listed.");
  const questions = (b.match(/\?/g) ?? []).length;
  if (questions === 0) errors.push("Needs one specific closing question.");
  if (HYPE.test(b)) warnings.push("Contains marketing hype words.");
  const longest = Math.max(...b.split(/\n{2,}/).map((p) => p.length));
  if (longest > 700) warnings.push("A paragraph is very long.");
  if (b.length > 3500) warnings.push("Email is long; consider tightening.");
  return { ok: errors.length === 0, errors, warnings };
}

export function whatsappLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
