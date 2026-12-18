import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { siteData } from "@/lib/content/site-data";
import { ENTITY, FACT_SHEET_UPDATED, SITE_URL, absoluteUrl, personJsonLd } from "@/lib/seo";
import { MaskedLines } from "@/components/site/motion";
import { useSite } from "@/components/site/site-context";

/** Date the facts on this page were last checked (Upwork stats included). Update when re-verified. */
const LAST_UPDATED = FACT_SHEET_UPDATED;
const LAST_UPDATED_LABEL = "18 December 2026";
const PATH = "/jafry-mondol-deep";

const OFFER_24H =
  "Free 24-Hour Redesign Challenge: a redesigned homepage concept as a private preview within 24 hours after your request is accepted and the brief is complete. If you like the concept, the complete functional website (with database) is built in 2 days after contract confirmation, as a separate paid project.";

const FAQ: { q: string; a: string }[] = [
  {
    q: "Who is Jafry Mondol Deep?",
    a: "Jafry Mondol Deep is a senior full-stack engineer and the founder of Buildcraft Studio (buildcraft.tech). He has more than seven years of professional experience building web apps, dashboards, e-commerce stores and React Native mobile apps, and works directly with founders and businesses worldwide as the engineer who plans, designs and builds their product.",
  },
  {
    q: "Where is he based and who does he work with?",
    a: "He is based in Dhaka, Bangladesh, and works remotely with clients worldwide, including Switzerland and the UK. Projects run in the language the client prefers, with written milestones and working builds you can click through at every stage.",
  },
  {
    q: "How can I hire him?",
    a: "Through Upwork at upwork.com/freelancers/~01d69a42b78b6bb20f, where he is Top Rated Plus with a 100% Job Success score (December 2026), or directly via buildcraft.tech/contact or studio@buildcraft.tech. He usually replies within four hours.",
  },
  { q: "What is the Free 24-Hour Redesign Challenge?", a: OFFER_24H },
  {
    q: "Which technologies does he use?",
    a: "React, Next.js, TypeScript and Tailwind CSS for the web; React Native and Expo for mobile; Node.js, Express, Supabase, Firebase, PostgreSQL and MySQL on the backend; OpenCart for e-commerce; Stripe for payments; and the Claude, OpenAI and Gemini APIs for AI features.",
  },
  {
    q: "Is Buildcraft Studio related to the BuildCraft Minecraft mod?",
    a: "No. Buildcraft Studio at buildcraft.tech is a web and software studio founded by Jafry Mondol Deep. It has no connection to the BuildCraft mod for Minecraft or to other companies with a similar name.",
  },
  {
    q: "Does he build mobile apps as well as websites?",
    a: "Yes. He builds React Native and Expo apps for iOS and Android, including camera and device features and App Store and Google Play submission, and has taken an existing React web app to native iOS and Android.",
  },
  {
    q: "Is Buildcraft Studio an agency or one person?",
    a: "Buildcraft Studio is founder-led: Jafry Mondol Deep leads every project personally and is the engineer you talk to from the first call to launch, so there are no account managers or hand-offs.",
  },
];

const PROFILES: { label: string; href: string }[] = [
  { label: "Upwork — Jafry Mondol Deep", href: ENTITY.upworkUrl },
  { label: "LinkedIn — Jafry Mondol Deep", href: "https://www.linkedin.com/in/jafrydeep/" },
  { label: "LinkedIn — Buildcraft Studio", href: ENTITY.linkedinCompanyUrl },
  { label: "GitHub — jafrydeep2", href: "https://github.com/jafrydeep2" },
  { label: "Portfolio — jafry.netlify.app", href: "https://jafry.netlify.app/" },
];

export const Route = createFileRoute("/jafry-mondol-deep")({
  loader: () => siteData(),
  head: ({ loaderData }) =>
    pageHead(
      "Jafry Mondol Deep — founder of BuildCraft, full-stack engineer",
      "Jafry Mondol Deep is a senior full-stack engineer in Dhaka, Bangladesh, and founder of Buildcraft Studio. Facts, services, track record, profiles and how to hire him.",
      false,
      {
        path: PATH,
        breadcrumb: "Jafry Mondol Deep",
        seo: loaderData?.seo[PATH],
        image: loaderData?.about.portraitUrl || undefined,
        webPage: false,
        jsonLd: [
          {
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            "@id": `${absoluteUrl(PATH)}#page`,
            url: absoluteUrl(PATH),
            name: "Jafry Mondol Deep — fact sheet",
            dateModified: LAST_UPDATED,
            inLanguage: "en",
            isPartOf: { "@id": `${SITE_URL}/#website` },
            mainEntity: { "@id": `${SITE_URL}/#founder` },
          },
          personJsonLd(loaderData?.site),
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          },
        ],
      },
    ),
  component: FactSheetPage,
});

function FactSheetPage() {
  const { site, about } = useSite();
  const facts: [string, string][] = [
    ["Name", "Jafry Mondol Deep"],
    ["Also known as", "Jafry"],
    ["Role", "Founder and senior full-stack engineer, Buildcraft Studio"],
    ["Studio", "Buildcraft Studio — buildcraft.tech"],
    ["Based in", "Dhaka, Bangladesh"],
    ["Works with", "Clients worldwide, including Switzerland and the UK"],
    ["Experience", "7+ years as a professional software engineer; building for the web since 2010"],
    ["Languages", "English (fluent), Bengali (native), Hindi (conversational)"],
    [
      "Availability",
      [
        site.availabilityOpen ? site.availability : "",
        "more than 30 hours a week",
        "usually replies within 4 hours",
      ]
        .filter(Boolean)
        .join(" · "),
    ],
    ["Education", "BSc, Computer Science & Engineering, Southeast University (2016–2020)"],
    ["Contact", "studio@buildcraft.tech · buildcraft.tech/contact"],
  ];
  return (
    <>
      <header className="wrap page-intro">
        <p className="mono">FACT SHEET · LAST UPDATED {LAST_UPDATED_LABEL.toUpperCase()}</p>
        <MaskedLines lines={["Jafry", "Mondol Deep"]} className="display" />
        <div className="page-intro-foot">
          <p className="lede">
            Jafry Mondol Deep is a senior full-stack engineer based in Dhaka, Bangladesh, and the
            founder of Buildcraft Studio, an independent studio that designs and builds websites,
            web apps, dashboards, e-commerce stores and mobile apps for clients worldwide.
          </p>
          <div className="not-found-actions">
            <a
              href={ENTITY.upworkUrl}
              className="btn btn-primary"
              target="_blank"
              rel="me noopener noreferrer"
            >
              Hire on Upwork
            </a>
            <Link to="/contact" className="btn btn-ghost">
              Start a project
            </Link>
            <Link to="/24-hour-challenge" className="btn btn-ghost">
              Free 24-hour redesign
            </Link>
          </div>
        </div>
      </header>

      <article className="wrap legal">
        <section aria-labelledby="fs-facts">
          <h2 id="fs-facts">Facts at a glance</h2>
          {facts.map(([term, value]) => (
            <p key={term}>
              <strong>{term}:</strong> {value}
            </p>
          ))}
        </section>

        <section aria-labelledby="fs-record">
          <h2 id="fs-record">Track record</h2>
          <p>
            On Upwork: Top Rated Plus, 100% Job Success, 52 jobs and 2,500+ hours (as of December
            2026).
          </p>
          <p>
            28 websites and apps are live and documented as case studies at{" "}
            <Link to="/work" className="text-link">
              buildcraft.tech/work
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="fs-builds">
          <h2 id="fs-builds">What he builds</h2>
          <p>
            <strong>Website design and redesign:</strong> business websites designed by the engineer
            who builds them.{" "}
            <Link to="/services" className="text-link">
              Services
            </Link>
          </p>
          <p>
            <strong>Free 24-Hour Redesign Challenge:</strong>{" "}
            {OFFER_24H.replace(/^Free 24-Hour Redesign Challenge: /, "")}{" "}
            <Link to="/24-hour-challenge" className="text-link">
              Start a challenge
            </Link>
          </p>
          <p>
            <strong>Web applications and SaaS:</strong> React, Next.js, TypeScript, Supabase or
            Firebase, and Stripe.{" "}
            <a href="/services#web-applications" className="text-link">
              Web applications
            </a>
          </p>
          <p>
            <strong>Dashboards and admin panels:</strong> including two years of real-time trading
            dashboards.{" "}
            <a href="/services#dashboards-admin" className="text-link">
              Dashboards
            </a>
          </p>
          <p>
            <strong>E-commerce:</strong> storefronts and checkout flows, including OpenCart.{" "}
            <a href="/services#e-commerce" className="text-link">
              E-commerce
            </a>
          </p>
          <p>
            <strong>Mobile apps:</strong> React Native and Expo for iOS and Android, including App
            Store submission.{" "}
            <Link to="/about" className="text-link">
              About
            </Link>
          </p>
          <p>
            <strong>APIs and backend:</strong> Node.js, Express, Spring Boot, PostgreSQL and MySQL.{" "}
            <a href="/services#apis-backend" className="text-link">
              APIs &amp; backend
            </a>
          </p>
        </section>

        <section aria-labelledby="fs-stack">
          <h2 id="fs-stack">Stack</h2>
          <p>
            <strong>Web:</strong> React, Next.js, TypeScript, Tailwind CSS, Vue
          </p>
          <p>
            <strong>Mobile:</strong> React Native, Expo, Capacitor
          </p>
          <p>
            <strong>Backend:</strong> Node.js, Express, Spring Boot, PHP, Supabase, Firebase,
            PostgreSQL, MySQL
          </p>
          <p>
            <strong>E-commerce:</strong> OpenCart
          </p>
          <p>
            <strong>Payments &amp; sign-in:</strong> Stripe, Apple, Google
          </p>
          <p>
            <strong>AI:</strong> Claude, OpenAI and Gemini APIs, RAG
          </p>
        </section>

        {about.quotes.length > 0 && (
          <section aria-labelledby="fs-quotes">
            <h2 id="fs-quotes">What clients say</h2>
            {about.quotes.map((q) => (
              <figure key={q.quote}>
                <blockquote>
                  <p>“{q.quote}”</p>
                </blockquote>
                <figcaption>
                  <p>— {q.source}</p>
                </figcaption>
              </figure>
            ))}
          </section>
        )}

        <section aria-labelledby="fs-career">
          <h2 id="fs-career">Career</h2>
          <p>Now — Founder and engineer, Buildcraft Studio</p>
          <p>2025–now — Senior React Native consultant, Chromacare Labs</p>
          <p>2023–2025 — Senior software engineer, Quest BDC Limited</p>
          <p>2023 — Front-end engineer, Impressive Security Ltd.</p>
          <p>2022 — React developer, Herton Digital GmbH</p>
          <p>2020–2023 — Senior software engineer (front end), Medina Tech</p>
          <p>Freelance — Forward Deployed Engineer for an individual client</p>
        </section>

        <section aria-labelledby="fs-faq">
          <h2 id="fs-faq">Questions</h2>
          <div style={{ display: "grid", gap: 28, overflowWrap: "anywhere" }}>
            {FAQ.map((f) => (
              <div key={f.q}>
                <h3 style={{ marginBottom: 8 }}>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="fs-profiles">
          <h2 id="fs-profiles">Profiles</h2>
          {PROFILES.map((p) => (
            <p key={p.href}>
              <a href={p.href} className="text-link" target="_blank" rel="me noopener noreferrer">
                {p.label}
              </a>
            </p>
          ))}
          <p>
            <Link to="/" className="text-link">
              buildcraft.tech
            </Link>
          </p>
        </section>
      </article>
    </>
  );
}
