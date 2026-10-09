import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { portfolioProjects, studio, type StudioProject } from "@/data/studio";
import { AnimatedHeading, Counter, Reveal } from "./motion";
import { ContactBand, Socials } from "./site-shell";
import { PlaceholderImage, ProjectCard, ServiceSection, ProcessSection } from "./home-sections";
export function WorkPage() {
  const [filter, setFilter] = useState("All");
  const categories = [
    "All",
    "Web applications",
    "Dashboards & admin",
    "E-commerce",
    "APIs & backend",
  ];
  return (
    <>
      <main id="main" className="public-page page-width">
        <p className="section-label">/ SELECTED WORK</p>
        <AnimatedHeading
          className="page-title"
          lines={["Proof, not", <span className="outlined">promises.</span>]}
        />
        <p className="page-summary">[Selected digital products, and the results behind them.]</p>
        <div className="filter-tabs" aria-label="Filter projects">
          {categories.map((category) => (
            <Button
              variant={filter === category ? "studio" : "studioOutline"}
              key={category}
              onClick={() => setFilter(category)}
            >
              {category}
            </Button>
          ))}
        </div>
        <div className="work-grid">
          {portfolioProjects
            .filter((project) => filter === "All" || project.category === filter)
            .map((project, index) => (
              <Reveal key={project.id}>
                <ProjectCard project={project} index={index} />
              </Reveal>
            ))}
        </div>
      </main>
      <ContactBand />
    </>
  );
}
export function ProjectPage({ project }: { project: StudioProject }) {
  const index = portfolioProjects.findIndex((item) => item.id === project.id);
  const next = portfolioProjects[(index + 1) % portfolioProjects.length];
  return (
    <>
      <main id="main" className="project-page">
        <div className="page-width">
          <div className="breadcrumb">
            <Link to="/work">Work</Link>
            <span>/</span>
            <span>{project.title}</span>
          </div>
          <AnimatedHeading
            className="project-title"
            lines={["[Project", <span className="outlined">Name]</span>]}
          />
          <p className="page-summary">{project.summary}</p>
          <div className="project-meta">
            {[
              { label: "Client", value: project.client },
              { label: "Year", value: project.year },
              { label: "Role", value: project.role },
            ].map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
            <div>
              <span>Links</span>
              <strong className="text-primary">[Live site ↗] · [GitHub ↗]</strong>
            </div>
          </div>
        </div>
        <Reveal className="project-cover wide-width">
          <div className="browser-bar">
            <i />
            <i />
            <i />
          </div>
          <PlaceholderImage label="[HERO SCREENSHOT · 1440×900]" />
          <span className="metric-badge metric-conversion">
            <strong>+[00]%</strong>
            <small>conversion</small>
          </span>
          <span className="metric-badge metric-load">
            <strong>[0.0]s</strong>
            <small>load time</small>
          </span>
        </Reveal>
        <div className="page-width">
          <Reveal className="challenge-grid section-space">
            <div>
              <p className="section-label">/ 01 — THE CHALLENGE</p>
              <h2>[Problem headline]</h2>
              <p>[Describe the client's problem, constraints and goals in 2–3 sentences.]</p>
            </div>
            <div>
              <p className="section-label">/ 02 — THE SOLUTION</p>
              <h2>[Solution headline]</h2>
              <p>[Describe the approach, architecture and key decisions in 2–3 sentences.]</p>
            </div>
          </Reveal>
          <Reveal className="results-section section-space">
            <p className="section-label">/ 03 — RESULTS</p>
            <div className="results-grid">
              {["[+00%]", "[0.0x]", "[00K]"].map((value) => (
                <div key={value}>
                  <Counter value={value} />
                  <small>[Metric name]</small>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
        <Reveal className="gallery-section wide-width section-space">
          <p className="section-label">/ 04 — GALLERY</p>
          <div className="gallery-grid">
            {["[SCREEN 2]", "[MOBILE VIEW]", "[SCREEN 3]", "[SCREEN 4 · DASHBOARD]"].map(
              (label) => (
                <PlaceholderImage key={label} label={label} />
              ),
            )}
          </div>
        </Reveal>
        <div className="page-width">
          <Reveal className="section-space">
            <p className="section-label">/ 05 — TECH STACK</p>
            <div className="tech-chips">
              {project.tech.map((tech) => (
                <span key={tech}>{tech}</span>
              ))}
            </div>
            <blockquote className="project-testimonial">
              <span className="stars">★★★★★</span>
              <p>“[Client testimonial about working together and the outcome.]”</p>
              <cite>[Client name] · [Role], [Company]</cite>
            </blockquote>
          </Reveal>
        </div>
      </main>
      {next && (
        <Link to="/work/$slug" params={{ slug: next.slug }} className="next-project">
          <span className="page-width">NEXT PROJECT</span>
          <div className="marquee-track">
            {[0, 1, 2, 3].map((i) => (
              <strong key={i}>[Next Project Name] → </strong>
            ))}
          </div>
        </Link>
      )}
    </>
  );
}
export function AboutPage() {
  return (
    <>
      <main id="main" className="public-page page-width">
        <p className="section-label">/ ABOUT THE STUDIO</p>
        <AnimatedHeading
          className="page-title"
          lines={["Jafry Mondol", <span className="outlined">Deep.</span>]}
        />
        <div className="about-grid section-space">
          <PlaceholderImage label="[OWNER PHOTO]" />
          <div>
            <span className="availability">
              <span className="status-dot" />
              Dhaka · Worldwide
            </span>
            <h2>Engineering with purpose.</h2>
            <p>
              I’m Jafry Mondol Deep, a full-stack developer based in Dhaka, Bangladesh, working with
              startups and brands worldwide.
            </p>
            <p>
              We engineer digital products that scale. From interfaces to infrastructure, the focus
              is clear: build thoughtful products on reliable foundations.
            </p>
            <h3>My toolkit</h3>
            <div className="tech-chips">
              {"JavaScript,TypeScript,React,Next.js,Vue,Tailwind,Node.js,Express,MySQL,PHP,Spring Boot,OpenCart"
                .split(",")
                .map((tech) => (
                  <span key={tech}>{tech}</span>
                ))}
            </div>
            <p className="section-label">FIND ME ON</p>
            <Socials />
          </div>
        </div>
      </main>
      <ContactBand />
    </>
  );
}
export function ServicesPage() {
  return (
    <>
      <main id="main">
        <div className="public-page page-width">
          <p className="section-label">/ FULL-STACK ENGINEERING</p>
          <AnimatedHeading
            className="page-title"
            lines={["Built to work.", <span className="outlined">Built to scale.</span>]}
          />
          <p className="page-summary">
            Full-stack engineering for startups and brands. From your first product to your next
            stage of growth.
          </p>
        </div>
        <ServiceSection />
        <ProcessSection />
      </main>
      <ContactBand />
    </>
  );
}
export function ProcessPage() {
  return (
    <>
      <main id="main">
        <div className="public-page page-width">
          <p className="section-label">/ OUR PROCESS</p>
          <AnimatedHeading
            className="page-title"
            lines={["From first idea", <span className="outlined">to launch.</span>]}
          />
          <p className="page-summary">A shared direction. Clear milestones. Weekly progress.</p>
        </div>
        <ProcessSection />
        <div className="page-width process-cta">
          <Button variant="studio" asChild>
            <Link to="/contact">
              Start a conversation <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </main>
      <ContactBand />
    </>
  );
}
