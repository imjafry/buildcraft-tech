import { Link } from "@tanstack/react-router";
import { ArrowDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrbitArt } from "./orbit-art";
import { statistics, studio } from "@/data/studio";
import { AnimatedHeading, Counter, Reveal } from "./motion";
import { ContactBand, Ticker } from "./site-shell";
import { ServiceSection, SelectedWork, ProcessSection, ReviewsSection } from "./home-sections";
export function StudioHome() {
  return (
    <>
      <main id="main">
        <section className="hero page-width">
          <div className="hero-topline">
            <span className="availability">
              <span className="status-dot" />
              {studio.availability} · Dhaka · Worldwide
            </span>
          </div>
          <div className="hero-main">
            <div className="hero-copy">
              <AnimatedHeading
                lines={[
                  "We engineer",
                  <span className="outlined">digital products</span>,
                  <>
                    that{" "}
                    <span className="text-primary">
                      scale<span className="cursor-blink">_</span>
                    </span>
                  </>,
                ]}
              />
              <Reveal className="hero-support">
                <p>{studio.description}</p>
                <div className="hero-buttons">
                  <Button variant="studio" asChild>
                    <Link to="/work">
                      See our work <ArrowDown />
                    </Link>
                  </Button>
                  <Button variant="studioOutline" asChild>
                    <Link to="/contact">Book a call</Link>
                  </Button>
                </div>
              </Reveal>
            </div>
            <OrbitArt />
          </div>
          <Reveal className="stats-strip">
            {statistics.map((stat) => (
              <div className="stat" key={stat.label}>
                <Counter className="stat-value" value={stat.value} />
                <span className="stat-label">{stat.label}</span>
              </div>
            ))}
          </Reveal>
        </section>
        <Ticker tech />
        <ServiceSection />
        <SelectedWork />
        <ProcessSection />
        <ReviewsSection />
      </main>
      <ContactBand />
    </>
  );
}
