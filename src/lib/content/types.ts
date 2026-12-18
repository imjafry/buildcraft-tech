/** Public website content model. Every document has a typed default in src/data/defaults.ts. */

export interface SocialLink {
  label: string;
  href: string;
}

export interface SiteSettings {
  name: string;
  domain: string;
  founder: string;
  founderRole: string;
  email: string;
  location: string;
  availability: string;
  availabilityOpen: boolean;
  description: string;
  socials: SocialLink[];
  bookingUrl: string;
}

export interface NavItem {
  label: string;
  href: string;
}

export interface Stat {
  value: string;
  label: string;
}

export interface HomeContent {
  heroLines: string[];
  heroIntro: string;
  heroAudience: string;
  primaryCta: string;
  secondaryCta: string;
  capabilitiesTitle: string;
  capabilitiesIntro: string;
  workTitle: string;
  workIntro: string;
  approachTitle: string;
  approachPoints: { title: string; body: string }[];
  stackTitle: string;
  stack: { layer: string; items: string[] }[];
  reviewsTitle: string;
  stats: Stat[];
  studioTitle: string;
  studioBody: string;
  challengeTeaserTitle: string;
  challengeTeaserBody: string;
}

export interface AboutContent {
  headline: string;
  intro: string;
  portraitUrl: string;
  portraitAlt: string;
  story: string[];
  principles: { title: string; body: string }[];
  toolkit: string[];
  workingTitle: string;
  working: string[];
  /** Short positioning line under the name. */
  tagline: string;
  /** Figures with a source; shown as counters. Keep them current. */
  stats: { value: string; label: string }[];
  statsNote: string;
  offers: { title: string; body: string }[];
  timeline: { period: string; title: string; org: string; body: string }[];
  /** Verbatim client words with where they came from. */
  quotes: { quote: string; source: string }[];
  aiNote: string;
  /** "Group: item, item, item" per entry. */
  stack: { group: string; items: string }[];
}

export interface ChallengeContent {
  headline: string;
  intro: string;
  cta: string;
  terms: string;
  steps: { title: string; body: string }[];
  included: string[];
  excluded: string[];
  whyTitle: string;
  why: { title: string; body: string }[];
  comparisonBeforeLabel: string;
  comparisonAfterLabel: string;
  comparisonNote: string;
  finalTitle: string;
  finalBody: string;
  industries: string[];
}

export interface FooterContent {
  headline: string;
  body: string;
}

export interface Service {
  id: string;
  slug: string;
  title: string;
  kicker: string;
  summary: string;
  description: string;
  capabilities: string[];
  technologies: string[];
  deliverables: string[];
  visual: "application" | "analytics" | "commerce" | "infrastructure";
  position: number;
}

export interface ProcessStage {
  id: string;
  title: string;
  summary: string;
  detail: string;
  outputs: string[];
  visualLabels: string[];
  position: number;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
}

export interface Faq {
  id: string;
  scope: "challenge" | "general" | "services";
  question: string;
  answer: string;
}

export interface Review {
  id: string;
  name: string;
  role: string;
  company: string;
  quote: string;
  rating: number;
  source: string;
  sourceUrl: string;
  featured: boolean;
  projectId: string | null;
}

export interface TitledText {
  title: string;
  description: string;
}

export interface TechGroup {
  group: string;
  items: string[];
}

export interface TechnicalArea {
  area: string;
  items: TitledText[];
}

export interface ProjectMediaItem {
  id: string;
  url: string;
  kind: "image" | "video";
  alt: string;
  caption: string;
  width: number | null;
  height: number | null;
}

export interface ProjectSummary {
  id: string;
  slug: string;
  title: string;
  category: string;
  categorySlug: string;
  clientName: string;
  year: string;
  role: string;
  summary: string;
  coverUrl: string;
  coverAlt: string;
  featured: boolean;
  technologies: string[];
  results: { value: string; label: string }[];
  status: "draft" | "published" | "archived";
}

export interface ProjectDetail extends ProjectSummary {
  overview: string;
  keyFeatures: TitledText[];
  problemsSolved: TitledText[];
  techGroups: TechGroup[];
  roleDetail: string;
  team: string;
  technicalDetails: TechnicalArea[];
  futurePlans: string;
  liveUrl: string;
  showExternalLink: boolean;
  preview: {
    mode: "embed" | "media" | "none";
    url: string;
    imageUrl: string;
    videoUrl: string;
    embeddable: boolean | null;
  };
  media: ProjectMediaItem[];
  testimonials: Review[];
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  publishedAt: string | null;
  updatedAt: string | null;
}

export interface SeoEntry {
  path: string;
  title: string;
  description: string;
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImageUrl: string;
  noindex: boolean;
}

export interface SiteData {
  source: "database" | "fallback";
  site: SiteSettings;
  navigation: NavItem[];
  home: HomeContent;
  about: AboutContent;
  challenge: ChallengeContent;
  footer: FooterContent;
  services: Service[];
  process: ProcessStage[];
  categories: Category[];
  projects: ProjectSummary[];
  reviews: Review[];
  faqs: Faq[];
  seo: Record<string, SeoEntry>;
}

export type ContentKey = "site" | "navigation" | "home" | "about" | "challenge" | "footer";

/** A Guide page (Patch 15): answer-first article served at /guides/<slug>. */
export interface GuideSummary {
  slug: string;
  title: string;
  summary: string;
  lastChecked: string;
  updatedAt: string;
}

export interface Guide extends GuideSummary {
  id: string;
  seoTitle: string;
  metaDescription: string;
  body: string;
  faqs: { question: string; answer: string }[];
  sources: { label: string; url: string; note: string }[];
  status: "draft" | "published";
  publishedAt: string;
}
