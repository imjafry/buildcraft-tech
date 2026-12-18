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
  founder: " Jafry ",
  founderRole: "Founder & full-stack engineer",
  email: "",
  location: "Dhaka, Bangladesh",
  availability: "Accepting 2 new clients",
  availabilityOpen: true,
  description:
    "Full-stack engineering for startups and brands. React, Next.js, Node and clean architecture, shipped fast.",
  socials: [
    { label: "Portfolio", href: "https://jafry.netlify.app/" },
    { label: "Upwork", href: "https://www.upwork.com/freelancers/~01d69a42b78b6bb20f" },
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
    {
      layer: "Web & interface",
      items: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Vue"],
    },
    {
      layer: "Mobile products",
      items: ["React Native", "Expo", "Capacitor", "iOS", "Android"],
    },
    {
      layer: "Backend & data",
      items: ["Node.js", "Supabase", "Firebase", "PostgreSQL", "REST APIs"],
    },
    {
      layer: "Payments & identity",
      items: ["Stripe", "Apple sign-in", "Google sign-in"],
    },
    {
      layer: "AI & LLM integrations",
      items: ["Claude API", "OpenAI API", "Gemini API", "RAG", "Agents", "Workflows"],
    },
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
  headline: "One senior engineer, from first call to launch.",
  tagline: "Senior full-stack engineer · React, Next.js, React Native and AI features",
  intro:
    "I’m Jafry Mondol Deep. I build complete web and mobile products: React and Next.js web apps, React Native apps for iOS and Android, and the AI features inside them. Founders and product teams bring me in when they need one person to own the build.",
  portraitUrl: "/founder/founder-2.jpg",
  portraitAlt: "Portrait of Jafry Mondol Deep",
  story: [
    "My interest in the web started in 2010 with hand-written XHTML and CSS pages. Since then I’ve spent more than seven years as a professional software engineer: front-end lead on trading dashboards, cross-platform mobile apps, e-commerce builds and, more recently, consumer healthcare.",
    "BuildCraft is the studio I run alongside that work. There are no account managers in between: you talk to the engineer who plans, designs and builds your product, and you get working builds to click through rather than status reports.",
  ],
  principles: [
    {
      title: "Agree the scope",
      body: "A short call or a written brief to agree on scope and priorities.",
    },
    { title: "Write the milestones", body: "Written milestones before any code is written." },
    {
      title: "Ship working builds",
      body: "Builds you can click through at every milestone, not just status updates.",
    },
    {
      title: "Hand over cleanly",
      body: "The repository, setup notes and deployment, ready for your team.",
    },
  ],
  toolkit: [
    "React",
    "Next.js",
    "TypeScript",
    "React Native",
    "Expo",
    "Node.js",
    "Supabase",
    "Firebase",
    "PostgreSQL",
    "Stripe",
    "Tailwind CSS",
  ],
  workingTitle: "Working together",
  working: [
    "Based in Dhaka, Bangladesh, working with clients worldwide.",
    "More than 30 hours a week available, usually replying within four hours.",
    "English (fluent), Bengali (native) and Hindi (conversational).",
  ],
  stats: [
    { value: "7+", label: "years as a professional software engineer" },
    { value: "52", label: "contracts completed and in progress on Upwork" },
    { value: "2,500+", label: "hours logged with Upwork clients" },
    { value: "100%", label: "Job Success score, Top Rated Plus" },
  ],
  statsNote: "Upwork figures as of November 2026.",
  offers: [
    {
      title: "Prototype to product",
      body: "A Lovable, Bolt, Replit or Cursor prototype that works as a demo but not with real users, data and payments. I review the code, fix auth and database security (Supabase RLS, Firebase rules), clean up the structure, connect Stripe and deploy it properly.",
    },
    {
      title: "SaaS MVPs and web apps",
      body: "Next.js, TypeScript, Supabase or Firebase and Stripe, with the dashboards and admin panels behind them. From a detailed spec, a Figma file or a rough idea.",
    },
    {
      title: "Mobile apps that ship",
      body: "React Native and Expo, camera and device features, and App Store and Google Play submission, including taking an existing React web app to native iOS and Android.",
    },
    {
      title: "AI inside your product",
      body: "Features built on the Claude, OpenAI and Gemini APIs: AI search, retrieval over your own documents, assistants and automated workflows, with sensible costs, guardrails and fallbacks.",
    },
    {
      title: "Data-heavy dashboards",
      body: "Two years of real-time trading and analytics dashboards: live data, charts, large tables and the performance work that keeps them fast.",
    },
  ],
  timeline: [
    {
      period: "Now",
      title: "Founder & engineer",
      org: "BuildCraft",
      body: "Websites, web apps and mobile products for clients in Switzerland, the UK and beyond, alongside Top Rated Plus freelance work on Upwork.",
    },
    {
      period: "2025 – now",
      title: "Senior React Native consultant",
      org: "Chromacare Labs",
      body: "Consumer healthcare app for at-home diagnostic testing: guided test flows, camera-based test scanning on iOS and Android, result history and secure sharing with providers.",
    },
    {
      period: "2023 – 2025",
      title: "Senior software engineer",
      org: "Quest BDC Limited",
      body: "Led front-end work: internal trading and market-analysis dashboards with live data and large tables, a financial news site with an admin panel, and a cross-platform React Native app.",
    },
    {
      period: "2023",
      title: "Front-end engineer",
      org: "Safety GPS Tracker",
      body: "New user-facing features for a vehicle-tracking dashboard, reusable components and performance work.",
    },
    {
      period: "2022",
      title: "React developer",
      org: "Herton Digital GmbH",
      body: "React development on a fixed-term contract.",
    },
    {
      period: "2020 – 2023",
      title: "Senior software engineer, front end",
      org: "Medina Tech",
      body: "Pixel-accurate React and Vue interfaces from Figma and Adobe XD, OpenCart e-commerce builds and cross-platform React Native apps.",
    },
    {
      period: "2016 – 2020",
      title: "BSc, Computer Science & Engineering",
      org: "Southeast University",
      body: "Graduated with a GPA of 3.80 out of 4.00. President of the university Computer Club in 2019.",
    },
  ],
  quotes: [
    {
      quote:
        "Jafry was very good and communicative, he got my app up onto the App Store and was very self autonomous.",
      source: "Upwork client · Fitness coaching app, React to native iOS and Android",
    },
    {
      quote: "Jafry is absolutely brilliant … a dream to work with.",
      source: "Upwork client · React website updates",
    },
  ],
  aiNote:
    "I use Claude, Cursor and similar tools every day. They let me prototype quickly and get productive on an unfamiliar codebase fast. I still make the architecture decisions, review every change and own the result. AI makes me faster; it doesn’t replace engineering judgment.",
  stack: [
    { group: "Web", items: "React, Next.js, TypeScript, Tailwind CSS, Vue" },
    { group: "Mobile", items: "React Native, Expo, Capacitor, iOS, Android" },
    { group: "Backend", items: "Node.js, Supabase, Firebase, PostgreSQL, REST APIs" },
    { group: "Payments & sign-in", items: "Stripe, Apple sign-in, Google sign-in" },
    { group: "AI", items: "Claude API, OpenAI API, Gemini API, RAG, agents and workflows" },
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
