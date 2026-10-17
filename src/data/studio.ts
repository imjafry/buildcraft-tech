export const studio = {
  name: "buildcraft.tech",
  owner: "Jafry Mondol Deep",
  email: "[YOUR EMAIL]",
  description:
    "Full-stack engineering for startups and brands. React, Next.js, Node and clean architecture, shipped fast.",
  availability: "Accepting 2 new clients",
  location: "Dhaka, Bangladesh",
};

export const socialLinks = [
  { label: "Portfolio", href: "https://jafry.netlify.app/" },
  { label: "Upwork", href: "https://www.upwork.com/freelancers/jafrydeep" },
  { label: "GitHub", href: "https://github.com/jafrydeep2" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/jafrydeep/" },
] as const;

export const services = [
  {
    number: "01",
    title: "Web applications",
    description: "SaaS platforms and portals built on React and Next.js.",
    tags: "REACT / NEXT.JS / VUE",
  },
  {
    number: "02",
    title: "Dashboards & admin",
    description: "Data-heavy internal tools your team enjoys using.",
    tags: "TYPESCRIPT / TAILWIND",
  },
  {
    number: "03",
    title: "E-commerce",
    description: "Fast stores and custom checkout flows.",
    tags: "OPENCART / MYSQL / PHP",
  },
  {
    number: "04",
    title: "APIs & backend",
    description: "Node, Express and SQL services that scale.",
    tags: "NODE.JS / EXPRESS / SPRING BOOT",
  },
];

export const processSteps = [
  { title: "Discover", description: "Goals, users and scope, aligned in a workshop." },
  { title: "Design", description: "Prototype and agree before writing code." },
  { title: "Build", description: "Weekly demos, clean code, tested releases." },
  { title: "Launch", description: "Deploy, monitor and keep improving." },
];

export interface StudioProject {
  id: string;
  slug: string;
  title: string;
  category: string;
  tech: string[];
  summary: string;
  client: string;
  year: string;
  role: string;
}
export const portfolioProjects: StudioProject[] = [
  {
    id: "project-1",
    slug: "project-1",
    title: "[Project name]",
    category: "Web applications",
    tech: ["React", "Next.js", "TypeScript", "Node.js", "MySQL", "Tailwind"],
    summary: "[One-sentence summary of what you built and the result it created for the client.]",
    client: "[Client name]",
    year: "[2026]",
    role: "[Full-stack build]",
  },
  {
    id: "project-2",
    slug: "project-2",
    title: "[Project name]",
    category: "Dashboards & admin",
    tech: ["React", "TypeScript", "Node.js", "MySQL"],
    summary: "[One-sentence summary of the dashboard and its impact.]",
    client: "[Client name]",
    year: "[2026]",
    role: "[Full-stack build]",
  },
  {
    id: "project-3",
    slug: "project-3",
    title: "[Project name]",
    category: "E-commerce",
    tech: ["Vue", "PHP", "MySQL", "Tailwind"],
    summary: "[One-sentence summary of the store and its impact.]",
    client: "[Client name]",
    year: "[2026]",
    role: "[Full-stack build]",
  },
  {
    id: "project-4",
    slug: "project-4",
    title: "[Project name]",
    category: "APIs & backend",
    tech: ["Next.js", "Node.js", "Express", "MySQL"],
    summary: "[One-sentence summary of the platform and its impact.]",
    client: "[Client name]",
    year: "[2026]",
    role: "[Full-stack build]",
  },
];

export interface StudioReview {
  id: string;
  name: string;
  role: string;
  company: string;
  quote: string;
  rating: number;
  source: string;
  published: boolean;
  featured: boolean;
}
export const initialReviews: StudioReview[] = [
  {
    id: "review-1",
    name: "[Client name]",
    role: "[Role]",
    company: "[Company]",
    quote: "[Short client quote about the result, e.g. delivery speed and quality.]",
    rating: 5,
    source: "Upwork",
    published: true,
    featured: true,
  },
  {
    id: "review-2",
    name: "[Client name]",
    role: "[Role]",
    company: "[Company]",
    quote: "[Short client quote about communication and reliability.]",
    rating: 5,
    source: "Upwork",
    published: true,
    featured: true,
  },
  {
    id: "review-3",
    name: "[Client name]",
    role: "[Role]",
    company: "[Company]",
    quote: "[Short client quote about the measurable business impact.]",
    rating: 5,
    source: "Upwork",
    published: true,
    featured: true,
  },
];

export const statistics = [
  { value: "[00]+", label: "Products shipped" },
  { value: "[00]", label: "Countries served" },
  { value: "[00]%", label: "Client satisfaction" },
  { value: "[0]+", label: "Years building" },
];
