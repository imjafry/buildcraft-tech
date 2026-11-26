/**
 * Default public content. Used when Supabase is not configured, when a table is not migrated yet,
 * and as the starting values in the admin editors. Everything here comes from the existing
 * buildcraft.tech site; nothing is invented (no clients, metrics, testimonials or awards).
 */
import type {
  AboutContent,
  Category,
  ChallengeContent,
  Faq,
  FooterContent,
  HomeContent,
  NavItem,
  ProcessStage,
  Service,
  SiteSettings,
} from "@/lib/content/types";

export const defaultSite: SiteSettings = {
  name: "BuildCraft",
  domain: "buildcraft.tech",
  founder: "Jafry Mondol Deep",
  founderRole: "Founder & full-stack engineer",
  email: "",
  location: "Dhaka, Bangladesh",
  availability: "Accepting 2 new clients",
  availabilityOpen: true,
  description:
    "Full-stack engineering for startups and brands. React, Next.js, Node and clean architecture, shipped fast.",
  socials: [
    { label: "Portfolio", href: "https://jafry.netlify.app/" },
    { label: "Upwork", href: "https://www.upwork.com/freelancers/jafrydeep" },
    { label: "GitHub", href: "https://github.com/jafrydeep2" },
    { label: "LinkedIn", href: "https://www.linkedin.com/in/jafrydeep/" },
  ],
  bookingUrl: "",
};

export const defaultNavigation: NavItem[] = [
  { label: "Work", href: "/work" },
  { label: "Services", href: "/services" },
  { label: "Process", href: "/process" },
  { label: "About", href: "/about" },
  { label: "24-hour challenge", href: "/24-hour-challenge" },
];

export const defaultHome: HomeContent = {
  heroLines: ["We engineer", "digital products", "that scale."],
  heroIntro:
    "Full-stack engineering for startups and brands. React, Next.js, Node and clean architecture, shipped fast.",
  heroAudience: "An independent studio in Dhaka, working with teams worldwide.",
  primaryCta: "Start a project",
  secondaryCta: "See the work",
  capabilitiesTitle: "From the first interaction to the last line of code.",
  capabilitiesIntro:
    "One studio for the interface, the services behind it and the data underneath — so nothing gets lost between handovers.",
  workTitle: "Proof, not promises.",
  workIntro: "Selected digital products and the engineering behind them.",
  approachTitle: "How the work is engineered",
  approachPoints: [
    {
      title: "Agree before building",
      body: "Every product starts with a brief and a prototype you can click through, so scope is settled before code is written.",
    },
    {
      title: "Weekly, visible progress",
      body: "Work ships in increments with a demo each week. You always know what is done and what comes next.",
    },
    {
      title: "Clean, tested foundations",
      body: "Typed code, clear architecture and tested critical paths keep the product easy to change after launch.",
    },
    {
      title: "Launch is a beginning",
      body: "Deployment, live checks and monitoring are part of the job, followed by iterations shaped by real feedback.",
    },
  ],
  stackTitle: "Technology we build with",
  stack: [
    { layer: "Interface", items: ["React", "Next.js", "Vue", "TypeScript", "Tailwind"] },
    { layer: "Services", items: ["Node.js", "Express", "Spring Boot", "PHP"] },
    { layer: "Data", items: ["PostgreSQL", "MySQL"] },
    { layer: "Commerce", items: ["OpenCart"] },
  ],
  reviewsTitle: "What clients say",
  stats: [],
  studioTitle: "A founder-led engineering studio",
  studioBody:
    "BuildCraft is led by Jafry Mondol Deep, a full-stack engineer based in Dhaka, Bangladesh. You work directly with the person designing and building your product — from the first workshop to the release.",
  challengeTeaserTitle: "See what your website could be in 24 hours.",
  challengeTeaserBody:
    "Send your current site and goals. Once your request is accepted, we design a redesigned concept within 24 hours and share a private preview.",
};

export const defaultAbout: AboutContent = {
  headline: "Engineering with purpose.",
  intro:
    "I’m Jafry Mondol Deep, a full-stack developer based in Dhaka, Bangladesh, working with startups and brands worldwide.",
  portraitUrl: "",
  portraitAlt: "Portrait of Jafry Mondol Deep",
  story: [
    "We engineer digital products that scale. From interfaces to infrastructure, the focus is clear: build thoughtful products on reliable foundations.",
    "BuildCraft is an independent studio. There are no account managers in between — you work directly with the engineer who plans, designs and builds your product.",
  ],
  principles: [
    {
      title: "Clarity first",
      body: "Goals, users and scope are agreed in writing before development starts.",
    },
    {
      title: "Craft in the details",
      body: "Interfaces, APIs and data models get the same care, because users feel all of them.",
    },
    {
      title: "Reliable delivery",
      body: "Weekly demos, tested releases and honest progress updates.",
    },
  ],
  toolkit: [
    "JavaScript",
    "TypeScript",
    "React",
    "Next.js",
    "Vue",
    "Tailwind",
    "Node.js",
    "Express",
    "MySQL",
    "PHP",
    "Spring Boot",
    "OpenCart",
  ],
  workingTitle: "Working together",
  working: [
    "Based in Dhaka, working with clients worldwide.",
    "Projects start with a discovery conversation and a written brief.",
    "Communication by email, video calls and a shared progress board.",
  ],
};

export const defaultChallenge: ChallengeContent = {
  headline: "Your website, redesigned in 24 hours.",
  intro:
    "Send us your current website and what you want it to achieve. Once your request is accepted and the brief is complete, we design a redesigned concept within 24 hours and share it with you as a private preview.",
  cta: "Start your 24-hour challenge",
  terms:
    "The 24 hours start only after we accept your request and have everything we need. The timer pauses while we wait for information from you.",
  steps: [
    {
      title: "Submit your website",
      body: "Share your current site, your business and what you would like to improve. Screenshots or brand files are welcome.",
    },
    {
      title: "We review your brief",
      body: "We check that the request is a good fit and confirm eligibility by email. If something is missing, we ask before starting.",
    },
    {
      title: "The 24 hours begin",
      body: "The clock starts once your request is accepted and the brief is complete. It pauses if we need to wait for you.",
    },
    {
      title: "You receive a private preview",
      body: "We send a private link to your redesigned website concept, ready to review and discuss.",
    },
  ],
  included: [
    "A redesigned concept of your homepage",
    "A responsive layout for desktop and mobile",
    "A visual direction based on your brand",
    "A private preview link",
  ],
  excluded: [
    "Moving your content or data to a new platform",
    "Integrations, payments or backend changes",
    "Hosting, domains or going live",
    "Pages beyond the agreed concept",
  ],
  whyTitle: "Why a developer-led redesign",
  why: [
    {
      title: "Designed to be built",
      body: "The concept is created by the engineer who would build it, so every screen is realistic to implement.",
    },
    {
      title: "Performance in mind",
      body: "Layouts, images and typography are chosen with loading speed and accessibility in mind from the start.",
    },
    {
      title: "A clear next step",
      body: "If you like the direction, the concept becomes the starting point for a scoped production project.",
    },
  ],
  comparisonBeforeLabel: "Current website",
  comparisonAfterLabel: "Redesigned concept",
  comparisonNote: "Illustration of a typical redesign — not a client project.",
  finalTitle: "Put your website to the test.",
  finalBody: "Tell us about your site. We review every request personally and reply by email.",
  industries: [
    "Professional services",
    "SaaS / software",
    "E-commerce / retail",
    "Hospitality / food",
    "Health / wellness",
    "Real estate",
    "Education",
    "Non-profit",
    "Other",
  ],
};

export const defaultFooter: FooterContent = {
  headline: "Let’s build.",
  body: "Tell us what you are building. You will hear back from the engineer who would build it.",
};

export const defaultServices: Service[] = [
  {
    id: "web-applications",
    slug: "web-applications",
    title: "Web applications",
    kicker: "Product engineering",
    summary: "SaaS platforms and portals built on React and Next.js.",
    description:
      "Customer-facing products and portals, engineered from the interface down to the data model so they stay fast and maintainable as they grow.",
    capabilities: [
      "SaaS platforms",
      "Client and partner portals",
      "Authentication and roles",
      "Responsive interfaces",
    ],
    technologies: ["React", "Next.js", "Vue", "TypeScript", "Tailwind"],
    deliverables: ["Product brief", "Interactive prototype", "Production application"],
    visual: "application",
    position: 1,
  },
  {
    id: "dashboards-admin",
    slug: "dashboards-admin",
    title: "Dashboards & admin",
    kicker: "Business intelligence",
    summary: "Data-heavy internal tools your team enjoys using.",
    description:
      "Internal tools that turn operational data into clear screens: tables, filters, workflows and reports your team can rely on every day.",
    capabilities: ["Admin panels", "Reporting dashboards", "Workflow tools", "Role-based access"],
    technologies: ["TypeScript", "React", "Tailwind", "Node.js"],
    deliverables: ["Information architecture", "Dashboard build", "Data integrations"],
    visual: "analytics",
    position: 2,
  },
  {
    id: "e-commerce",
    slug: "e-commerce",
    title: "E-commerce",
    kicker: "Digital commerce",
    summary: "Fast stores and custom checkout flows.",
    description:
      "Online stores and checkout flows built for speed and clarity, from catalogue structure to the last step of payment.",
    capabilities: [
      "Storefronts",
      "Custom checkout flows",
      "Catalogue management",
      "Performance tuning",
    ],
    technologies: ["OpenCart", "PHP", "MySQL", "Vue"],
    deliverables: ["Store build", "Checkout flow", "Launch support"],
    visual: "commerce",
    position: 3,
  },
  {
    id: "apis-backend",
    slug: "apis-backend",
    title: "APIs & backend",
    kicker: "Connected systems",
    summary: "Node, Express and SQL services that scale.",
    description:
      "Backend services and APIs that connect products, partners and data — designed with clear contracts, validation and room to scale.",
    capabilities: ["REST APIs", "Integrations", "Database design", "Background jobs"],
    technologies: ["Node.js", "Express", "Spring Boot", "MySQL", "PostgreSQL"],
    deliverables: ["API design", "Service implementation", "Documentation"],
    visual: "infrastructure",
    position: 4,
  },
];

export const defaultProcess: ProcessStage[] = [
  {
    id: "discover",
    title: "Discover",
    summary: "Goals, users and scope, aligned in a workshop.",
    detail:
      "Start with the right questions. Define the product, map the user journey and turn priorities into a focused plan.",
    outputs: ["Product brief", "User journeys", "Scope & milestones"],
    visualLabels: ["Goals", "Users", "Scope", "Plan"],
    position: 1,
  },
  {
    id: "design",
    title: "Design",
    summary: "Prototype and agree before writing code.",
    detail:
      "Make the idea tangible. Explore the interface, connect the key screens and refine the experience before development.",
    outputs: ["Wireframes", "Interactive prototype", "Design system"],
    visualLabels: ["Layout", "Components", "Prototype", "Review"],
    position: 2,
  },
  {
    id: "build",
    title: "Build",
    summary: "Weekly demos, clean code, tested releases.",
    detail:
      "Build in clear increments. Connect the interface and services, test the critical paths and review progress together.",
    outputs: ["Full-stack development", "Quality checks", "Weekly demos"],
    visualLabels: ["Interface", "Services", "Tests", "Release"],
    position: 3,
  },
  {
    id: "launch",
    title: "Launch",
    summary: "Deploy, monitor and keep improving.",
    detail:
      "Bring the product into the real world. Prepare deployment, check the live experience and use feedback to shape what comes next.",
    outputs: ["Deployment", "Live checks", "Next iteration"],
    visualLabels: ["Deploy", "Monitor", "Feedback", "Improve"],
    position: 4,
  },
];

export const defaultCategories: Category[] = [
  { id: "web-applications", slug: "web-applications", name: "Web applications" },
  { id: "dashboards-admin", slug: "dashboards-admin", name: "Dashboards & admin" },
  { id: "e-commerce", slug: "e-commerce", name: "E-commerce" },
  { id: "apis-backend", slug: "apis-backend", name: "APIs & backend" },
];

export const defaultFaqs: Faq[] = [
  {
    id: "faq-1",
    scope: "challenge",
    question: "When does the 24 hours start?",
    answer:
      "The clock starts when we accept your request and have everything we need from you. If we have to wait for information during the redesign, the timer pauses until it arrives.",
  },
  {
    id: "faq-2",
    scope: "challenge",
    question: "What will I receive?",
    answer:
      "A private preview link to a redesigned website concept based on your current site and the goals you describe.",
  },
  {
    id: "faq-3",
    scope: "challenge",
    question: "Is the concept a finished website?",
    answer:
      "No. It is a design and front-end concept that shows the direction. Moving content, integrations and hosting to a production website is a separate project.",
  },
  {
    id: "faq-4",
    scope: "challenge",
    question: "Is every request accepted?",
    answer:
      "We review each request first and confirm whether it is a good fit before starting. If we need more information we will ask by email.",
  },
  {
    id: "faq-5",
    scope: "challenge",
    question: "What happens to the files I upload?",
    answer:
      "Attachments are stored privately and are only visible to the studio while we review and work on your request.",
  },
];

export const contentDefaults = {
  site: defaultSite,
  navigation: defaultNavigation,
  home: defaultHome,
  about: defaultAbout,
  challenge: defaultChallenge,
  footer: defaultFooter,
};

/** Project-type options for the contact form, matching the service list. */
export const inquiryServiceOptions = [
  "Web application",
  "Dashboard & admin",
  "E-commerce",
  "APIs & backend",
  "Something else",
];
export const inquiryBudgetOptions = [
  "Under $1,000",
  "$1,000–$5,000",
  "$5,000–$10,000",
  "$10,000+",
  "Let’s discuss",
];
export const inquiryTimelineOptions = [
  "As soon as possible",
  "1–3 months",
  "3–6 months",
  "Flexible",
];
