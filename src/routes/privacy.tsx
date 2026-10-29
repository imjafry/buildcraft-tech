import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { reopenConsent } from "@/components/studio/consent-banner";
import { Button } from "@/components/ui/button";
import { ContactBand } from "@/components/studio/site-shell";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy & cookie policy",
      "How buildcraft.tech collects, uses and protects personal data, and how you can manage cookie and analytics preferences.",
      false,
      { path: "/privacy", breadcrumb: "Privacy" },
    ),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <>
      <main id="main" className="page-width legal-page">
        <p className="section-label">LEGAL</p>
        <h1 className="page-title">Privacy & cookies.</h1>
        <p className="page-summary">Last updated: October 2026</p>
        <section>
          <h2>What we collect</h2>
          <p>
            When you send a project inquiry we receive your name, email, company, service, budget and
            project description. We use it only to reply and prepare a proposal.
          </p>
        </section>
        <section>
          <h2>Cookies</h2>
          <p>
            Necessary storage remembers your cookie choice. Analytics and marketing cookies (for
            example Google Analytics or Google Ads) load only if you allow them.
          </p>
          <Button variant="studioOutline" onClick={reopenConsent}>
            Change cookie preferences
          </Button>
        </section>
        <section>
          <h2>Your rights</h2>
          <p>
            You can ask us to access, correct or delete your data at any time through the{" "}
            <Link to="/contact">contact form</Link>.
          </p>
        </section>
      </main>
      <ContactBand />
    </>
  );
}
