import { Link } from "@tanstack/react-router";
import type { Guide, GuideSummary } from "@/lib/content/types";
import { renderMarkdown } from "@/lib/markdown";

const fmtDay = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      });
};

/** Answer-first article: short answer, body, FAQs, sources, then the next step. */
export function GuidePage({ guide, isDraft = false }: { guide: Guide; isDraft?: boolean }) {
  const { html, headings } = renderMarkdown(guide.body);
  const checked = fmtDay(guide.lastChecked || guide.updatedAt);
  return (
    <>
      {isDraft && (
        <p className="wrap guide-draft mono" role="status">
          Draft preview: only signed-in admins can see this page.
        </p>
      )}
      <header className="wrap page-intro guide-intro">
        <p className="mono guide-kicker">
          <Link to="/guides">Guides</Link>
        </p>
        <h1 className="display guide-title">{guide.title}</h1>
        <div className="page-intro-foot">
          <p className="lede guide-byline">
            By{" "}
            <Link to="/jafry-mondol-deep" rel="author">
              Jafry Mondol Deep
            </Link>
            , founder of Buildcraft Studio{checked ? ` · Last checked ${checked}` : ""}
          </p>
        </div>
      </header>
      <article className="wrap legal guide">
        {guide.summary && (
          <section className="guide-answer" aria-label="Short answer">
            <h2>Short answer</h2>
            {guide.summary
              .split(/\n{2,}/)
              .filter(Boolean)
              .map((p, i) => (
                <p key={i}>{p.trim()}</p>
              ))}
          </section>
        )}
        {headings.filter((h) => h.level === 2).length >= 3 && (
          <nav className="guide-toc" aria-label="On this page">
            <p className="mono">On this page</p>
            <ol>
              {headings
                .filter((h) => h.level === 2)
                .map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`}>{h.text}</a>
                  </li>
                ))}
            </ol>
          </nav>
        )}
        {html && <div className="guide-body" dangerouslySetInnerHTML={{ __html: html }} />}
        {guide.faqs.length > 0 && (
          <section className="guide-faqs">
            <h2 id="faq">Frequently asked questions</h2>
            {guide.faqs.map((f) => (
              <div key={f.question} className="guide-faq">
                <h3>{f.question}</h3>
                <p>{f.answer}</p>
              </div>
            ))}
          </section>
        )}
        {guide.sources.length > 0 && (
          <section className="guide-sources">
            <h2 id="sources">Sources</h2>
            <ol>
              {guide.sources.map((s) => (
                <li key={`${s.label}${s.url}`}>
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer">
                      {s.label}
                    </a>
                  ) : (
                    s.label
                  )}
                  {s.note ? ` — ${s.note}` : ""}
                </li>
              ))}
            </ol>
          </section>
        )}
        <section className="guide-cta">
          <h2>Talk to the engineer who builds it</h2>
          <p>
            Buildcraft Studio is founder-led: you work directly with Jafry Mondol Deep from the
            first call to launch.
          </p>
          <div className="guide-cta-actions">
            <Link to="/24-hour-challenge" className="btn btn-primary">
              Free 24-Hour Redesign Challenge
            </Link>
            <Link to="/contact" className="btn">
              Start a project
            </Link>
          </div>
        </section>
      </article>
    </>
  );
}

export function GuideList({ guides }: { guides: GuideSummary[] }) {
  return (
    <>
      <header className="wrap page-intro">
        <h1 className="display">Guides</h1>
        <div className="page-intro-foot">
          <p className="lede">
            Straight answers on website redesign, costs and building web and mobile products, by
            Jafry Mondol Deep of Buildcraft Studio.
          </p>
        </div>
      </header>
      <section className="wrap legal guide-list">
        {guides.length ? (
          <ul>
            {guides.map((g) => (
              <li key={g.slug}>
                <h2>
                  <Link to="/guides/$slug" params={{ slug: g.slug }}>
                    {g.title}
                  </Link>
                </h2>
                {g.summary && <p>{g.summary.split(/\n{2,}/)[0]}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p>New guides are on the way.</p>
        )}
      </section>
    </>
  );
}
