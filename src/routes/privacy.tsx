import { createFileRoute, Link } from "@tanstack/react-router";
import { pageHead } from "@/lib/page-head";
import { reopenConsent } from "@/components/site/consent-banner";
import { MaskedLines } from "@/components/site/motion";
import { useSite } from "@/components/site/site-context";

export const Route = createFileRoute("/privacy")({
  head: () =>
    pageHead(
      "Privacy & cookie policy",
      "How Buildcraft Studio collects, uses and protects personal data from project inquiries and 24-hour challenge requests, and how to manage cookie preferences.",
      false,
      { path: "/privacy", breadcrumb: "Privacy" },
    ),
  component: PrivacyPage,
});

function PrivacyPage() {
  const { site } = useSite();
  return (
    <>
      <header className="wrap page-intro">
        <MaskedLines lines={["Privacy &", "cookies."]} className="display" />
        <div className="page-intro-foot">
          <p className="lede">Last updated: December 2026</p>
        </div>
      </header>
      <article className="wrap legal">
        <section>
          <h2>What we collect</h2>
          <p>
            When you send a project inquiry we receive your name, email, company, the service you
            need, budget, timeline and project description.
          </p>
          <p>
            When you submit the 24-hour redesign challenge we also receive your website address,
            industry, the problems and improvements you describe, reference websites, any additional
            information and the files you choose to upload.
          </p>
          <p>
            To protect the forms from abuse we keep a one-way hash of your network address and your
            browser’s user-agent string for a short time. We never store the address itself.
          </p>
          <p>
            With your inquiry or challenge request we also record which website referred you (its
            name only, for example a search engine or an AI assistant), any campaign tags in the
            link you followed, and the first page you opened. This is not stored in a cookie.
          </p>
        </section>
        <section>
          <h2>How we use it</h2>
          <p>
            Only to review your request, reply to you, prepare a proposal or redesign concept, and
            keep a record of our conversation. We do not sell or share your details for marketing.
          </p>
        </section>
        <section>
          <h2>Where it is stored</h2>
          <p>
            Form submissions and files are stored in our database and private file storage
            (Supabase). Challenge attachments are private and visible only to the studio. Email
            notifications may be delivered through an email provider.
          </p>
        </section>
        <section>
          <h2>Cookies</h2>
          <p>
            Necessary storage remembers your cookie choice and keeps admin sign-in working.
            Analytics and marketing cookies load only if you allow them.
          </p>
          <button type="button" className="btn btn-ghost" onClick={reopenConsent}>
            Change cookie preferences
          </button>
        </section>
        <section>
          <h2>Your rights</h2>
          <p>
            You can ask us to access, correct or delete your data at any time through the{" "}
            <Link to="/contact" className="text-link">
              contact form
            </Link>
            {site.email ? (
              <>
                {" "}
                or by email at{" "}
                <a className="text-link" href={`mailto:${site.email}`}>
                  {site.email}
                </a>
              </>
            ) : null}
            .
          </p>
        </section>
      </article>
    </>
  );
}
