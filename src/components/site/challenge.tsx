import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowDown,
  ArrowUpRight,
  Check,
  FileText,
  Loader2,
  Minus,
  Paperclip,
  X,
} from "lucide-react";
import { useSite } from "./site-context";
import { MaskedLines, Reveal, easeOut } from "./motion";
import { Field } from "./contact";
import {
  attachmentRules,
  challengeSchema,
  emptyChallenge,
  safeFileName,
  validateAttachment,
  type ChallengeInput,
} from "@/lib/challenge";
import { submitChallenge } from "@/lib/forms.functions";
import { sendWeb3Forms } from "@/lib/inquiry-submission";
import { trackEvent } from "@/lib/consent";

/* ---------- Hero visual: a dated layout being rebuilt under a scan line ---------- */
function RedesignInProgress() {
  return (
    <div className="rip" aria-hidden="true">
      <div className="rip-bar">
        <span>
          <i />
          <i />
          <i />
        </span>
        <span className="mono">yourbusiness.com</span>
        <span className="rip-status mono">redesign in progress</span>
      </div>
      <div className="rip-stage">
        <div className="rip-layer rip-old">
          <div className="old-top">
            <b />
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className="old-banner">
            <span>WELCOME TO OUR WEBSITE!!!</span>
          </div>
          <div className="old-cols">
            <div />
            <div />
            <div />
          </div>
          <div className="old-text">
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="rip-layer rip-new">
          <div className="new-top">
            <b />
            <span>
              <i />
              <i />
              <i />
            </span>
            <em />
          </div>
          <div className="new-hero">
            <strong>What you do, clearly presented.</strong>
            <p>A fast homepage that makes it easy to get in touch.</p>
            <span />
          </div>
          <div className="new-row">
            <div />
            <div />
          </div>
        </div>
        <div className="rip-scan" />
      </div>
    </div>
  );
}

/* ---------- Before / after comparison slider ---------- */
function Comparison() {
  const { challenge } = useSite();
  const [pos, setPos] = useState(50);
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const fromPointer = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <figure className="compare">
      <div
        ref={box}
        className="compare-box"
        style={{ "--pos": `${pos}%` } as React.CSSProperties}
        onPointerDown={(e) => {
          dragging.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e.clientX);
        }}
        onPointerMove={(e) => dragging.current && fromPointer(e.clientX)}
        onPointerUp={() => {
          dragging.current = false;
        }}
      >
        <div className="compare-pane compare-before" aria-hidden="true">
          <div className="cb-nav">
            <b>Your Brand</b>
            <span>Home · About Us · Services · Gallery · Contact Us</span>
          </div>
          <div className="cb-banner">Welcome to our website</div>
          <div className="cb-body">
            <p>
              We provide quality services to our valued customers since many years. Please browse
              our pages to learn more about what we offer and contact us for further information.
            </p>
            <div className="cb-boxes">
              <span>Service 1</span>
              <span>Service 2</span>
              <span>Service 3</span>
            </div>
            <p className="cb-small">Click here to read more &gt;&gt;</p>
          </div>
        </div>
        <div className="compare-pane compare-after" aria-hidden="true">
          <div className="ca-nav">
            <b>Your Brand</b>
            <span>Services</span>
            <span>Work</span>
            <em>Book a call</em>
          </div>
          <div className="ca-hero">
            <strong>Help clients find you — and choose you.</strong>
            <p>A clear offer, proof up front and one obvious next step.</p>
            <span className="ca-cta">Book a call</span>
          </div>
          <div className="ca-proof">
            <i />
            <i />
            <i />
            <i />
          </div>
        </div>
        <div className="compare-handle" aria-hidden="true">
          <span />
        </div>
        <span className="compare-label compare-label-before">
          {challenge.comparisonBeforeLabel}
        </span>
        <span className="compare-label compare-label-after">{challenge.comparisonAfterLabel}</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(pos)}
          onChange={(e) => setPos(Number(e.target.value))}
          className="compare-range"
          aria-label="Compare the current website with the redesigned concept"
          aria-valuetext={`${Math.round(pos)}% redesigned concept shown`}
        />
      </div>
      <figcaption>{challenge.comparisonNote}</figcaption>
    </figure>
  );
}

/* ---------- Submission form ---------- */
type Phase = "idle" | "sending" | "uploading" | "done";

function ChallengeForm() {
  const { challenge } = useSite();
  const reduced = useReducedMotion();
  const [form, setForm] = useState<ChallengeInput>(emptyChallenge);
  const [errors, setErrors] = useState<Partial<Record<keyof ChallengeInput, string>>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [submitError, setSubmitError] = useState("");
  const [result, setResult] = useState<{
    reference?: string | undefined;
    uploadNote?: string | undefined;
  }>({});
  const [dragOver, setDragOver] = useState(false);
  const startedAt = useRef(Date.now());
  const formRef = useRef<HTMLFormElement>(null);
  const change = <K extends keyof ChallengeInput>(key: K, value: ChallengeInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const aria = (key: keyof ChallengeInput) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${key}-error` : undefined,
  });

  const addFiles = useCallback(
    (list: FileList | File[]) => {
      const problems: string[] = [];
      const next = [...files];
      for (const file of Array.from(list)) {
        const issue = validateAttachment(file);
        if (issue) problems.push(issue);
        else if (next.length >= attachmentRules.maxFiles)
          problems.push(`You can attach up to ${attachmentRules.maxFiles} files.`);
        else if (!next.some((f) => f.name === file.name && f.size === file.size)) next.push(file);
      }
      setFiles(next);
      setFileError([...new Set(problems)].join(" "));
    },
    [files],
  );

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
  };

  const submit = async () => {
    const parsed = challengeSchema.safeParse(form);
    if (!parsed.success) {
      const next: Partial<Record<keyof ChallengeInput, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof ChallengeInput;
        if (!next[key]) next[key] = issue.message;
      }
      setErrors(next);
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus(),
      );
      return;
    }
    setErrors({});
    setSubmitError("");
    setPhase("sending");
    try {
      const outcome = await submitChallenge({
        data: { ...parsed.data, website: form.website, startedAt: startedAt.current },
      });
      if (!outcome.ok) throw new Error(outcome.error);
      let uploadNote: string | undefined;
      if (outcome.stored && outcome.uploadToken && files.length) {
        setPhase("uploading");
        const { getSupabase } = await import("@/lib/supabase/client");
        const supabase = getSupabase();
        let failed = 0;
        for (const file of files) {
          const path = `${outcome.uploadToken}/${safeFileName(file.name)}`;
          const up = await supabase?.storage
            .from("challenge-attachments")
            .upload(path, file, { contentType: file.type, upsert: false });
          const reg =
            !up || up.error
              ? { error: up?.error ?? new Error("Storage unavailable") }
              : await supabase!.rpc("register_challenge_attachment", {
                  _upload_token: outcome.uploadToken,
                  _storage_path: path,
                  _file_name: file.name,
                  _mime_type: file.type,
                  _size_bytes: file.size,
                });
          if (reg.error) failed += 1;
        }
        if (failed)
          uploadNote = `${failed} of ${files.length} attachments could not be uploaded. You can send them by replying to our email.`;
      }
      if (!outcome.stored && !outcome.emailed) {
        const d = parsed.data;
        const mail = await sendWeb3Forms(`24-hour challenge request — ${d.company}`, d.email, {
          name: d.fullName,
          email: d.email,
          company: d.company,
          website: d.websiteUrl,
          industry: d.industry,
          problems: d.currentProblems,
          improvements: d.desiredImprovements,
          references: d.referenceSites || "—",
          additional: d.additionalInfo || "—",
          attachments: files.length
            ? `${files.length} file(s) — ask the visitor to email them`
            : "none",
        });
        if (!mail.ok) throw new Error(mail.error);
      }
      setResult({ reference: outcome.reference, uploadNote });
      setPhase("done");
      trackEvent("generate_lead", { form_name: "24_hour_challenge" });
    } catch (error) {
      setPhase("idle");
      setSubmitError(
        error instanceof Error ? error.message : "We couldn’t send your request. Please try again.",
      );
    }
  };

  if (phase === "done") {
    return (
      <motion.div
        className="form-success"
        role="status"
        initial={reduced ? false : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: easeOut }}
      >
        <span className="success-mark" aria-hidden="true">
          <Check />
        </span>
        <h3 className="h-block">Request received.</h3>
        {result.reference && result.reference !== "BC-RECEIVED" && (
          <p className="mono success-ref">Reference {result.reference}</p>
        )}
        <p className="body-copy">
          We’ll review your website and brief, then email {form.email} to confirm whether we can
          take it on. The 24 hours start only once your request is accepted and complete.
        </p>
        {result.uploadNote && <p className="form-error">{result.uploadNote}</p>}
        <Link to="/work" className="btn btn-ghost">
          See our work while you wait
        </Link>
      </motion.div>
    );
  }

  const busy = phase !== "idle";
  return (
    <form
      ref={formRef}
      className="challenge-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      aria-label="24-hour challenge request"
    >
      <div className="hp" aria-hidden="true">
        <label>
          Leave this field empty
          <input
            tabIndex={-1}
            autoComplete="off"
            value={form.website}
            onChange={(e) => change("website", e.target.value)}
          />
        </label>
      </div>
      <fieldset>
        <legend>About you</legend>
        <div className="form-2">
          <Field id="fullName" label="Full name" error={errors.fullName}>
            <input
              id="fullName"
              autoComplete="name"
              value={form.fullName}
              onChange={(e) => change("fullName", e.target.value)}
              {...aria("fullName")}
            />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={form.email}
              onChange={(e) => change("email", e.target.value)}
              {...aria("email")}
            />
          </Field>
          <Field id="company" label="Company or business name" error={errors.company}>
            <input
              id="company"
              autoComplete="organization"
              value={form.company}
              onChange={(e) => change("company", e.target.value)}
              {...aria("company")}
            />
          </Field>
          <Field id="industry" label="Industry" error={errors.industry}>
            <select
              id="industry"
              value={form.industry}
              onChange={(e) => change("industry", e.target.value)}
              {...aria("industry")}
            >
              <option value="">Choose your industry</option>
              {challenge.industries.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </Field>
        </div>
      </fieldset>
      <fieldset>
        <legend>Your website</legend>
        <Field id="websiteUrl" label="Current website address" error={errors.websiteUrl}>
          <input
            id="websiteUrl"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="yourbusiness.com"
            value={form.websiteUrl}
            onChange={(e) => change("websiteUrl", e.target.value)}
            {...aria("websiteUrl")}
          />
        </Field>
        <Field
          id="currentProblems"
          label="What isn’t working today?"
          hint="For example: dated look, slow pages, unclear offer, few enquiries."
          error={errors.currentProblems}
        >
          <textarea
            id="currentProblems"
            rows={4}
            value={form.currentProblems}
            onChange={(e) => change("currentProblems", e.target.value)}
            {...aria("currentProblems")}
          />
        </Field>
        <Field
          id="desiredImprovements"
          label="What would you like to improve?"
          hint="Goals for the redesign — what should visitors understand or do?"
          error={errors.desiredImprovements}
        >
          <textarea
            id="desiredImprovements"
            rows={4}
            value={form.desiredImprovements}
            onChange={(e) => change("desiredImprovements", e.target.value)}
            {...aria("desiredImprovements")}
          />
        </Field>
        <Field
          id="referenceSites"
          label="Websites you like (optional)"
          hint="Links to sites whose look or feel you admire."
          error={errors.referenceSites}
        >
          <textarea
            id="referenceSites"
            rows={2}
            value={form.referenceSites}
            onChange={(e) => change("referenceSites", e.target.value)}
            {...aria("referenceSites")}
          />
        </Field>
        <Field
          id="additionalInfo"
          label="Anything else we should know? (optional)"
          error={errors.additionalInfo}
        >
          <textarea
            id="additionalInfo"
            rows={3}
            value={form.additionalInfo}
            onChange={(e) => change("additionalInfo", e.target.value)}
            {...aria("additionalInfo")}
          />
        </Field>
      </fieldset>
      <fieldset>
        <legend>Files (optional)</legend>
        <label
          className="dropzone"
          data-over={dragOver || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <Paperclip aria-hidden="true" />
          <span>
            <strong>Add logos, screenshots or a brief</strong>Drop files here or browse — PNG, JPEG,
            WebP, GIF or PDF, up to 10 MB each, 5 files.
          </span>
          <input
            type="file"
            multiple
            accept={attachmentRules.accept}
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {fileError && (
          <p className="field-error" role="alert">
            {fileError}
          </p>
        )}
        {files.length > 0 && (
          <ul className="file-list">
            {files.map((f) => (
              <li key={f.name + f.size}>
                <FileText aria-hidden="true" />
                <span>{f.name}</span>
                <small>{(f.size / 1024 / 1024).toFixed(1)} MB</small>
                <button
                  type="button"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => setFiles((list) => list.filter((x) => x !== f))}
                >
                  <X />
                </button>
              </li>
            ))}
          </ul>
        )}
      </fieldset>
      <div className="field consent" data-invalid={errors.consent ? true : undefined}>
        <label>
          <input
            type="checkbox"
            checked={form.consent === true}
            onChange={(e) => change("consent", e.target.checked as true)}
            {...aria("consent")}
          />
          <span>
            I agree that BuildCraft stores and uses these details and files to review my request and
            contact me about it, as described in the{" "}
            <Link to="/privacy" className="text-link">
              privacy policy
            </Link>
            .
          </span>
        </label>
        {errors.consent && (
          <p className="field-error" id="consent-error" role="alert">
            {errors.consent}
          </p>
        )}
      </div>
      {submitError && (
        <p className="form-error" role="alert">
          {submitError}
        </p>
      )}
      <div className="form-actions">
        <p className="form-note">{challenge.terms}</p>
        <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
          {busy ? (
            <>
              <Loader2 className="spin" aria-hidden="true" />{" "}
              {phase === "uploading" ? "Uploading files…" : "Sending…"}
            </>
          ) : (
            <>
              Submit my website <ArrowUpRight className="arrow" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}

/* ---------- FAQ ---------- */
function Faq() {
  const { faqs } = useSite();
  const list = faqs.filter((f) => f.scope === "challenge");
  if (!list.length) return null;
  return (
    <section className="section wrap challenge-faq" aria-labelledby="faq-title">
      <h2 id="faq-title" className="h-section">
        Questions
      </h2>
      <div className="faq-list">
        {list.map((f) => (
          <details key={f.id}>
            <summary>
              {f.question}
              <span aria-hidden="true">
                <Minus />
                <Minus />
              </span>
            </summary>
            <p>{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ChallengePage() {
  const { challenge, site } = useSite();
  const scrollToForm = () =>
    document
      .getElementById("challenge-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  const onKey = (e: KeyboardEvent<HTMLAnchorElement>) => {
    if (e.key === " ") {
      e.preventDefault();
      scrollToForm();
    }
  };
  useEffect(() => {
    if (window.location.hash === "#challenge-form") scrollToForm();
  }, []);
  return (
    <div className="challenge">
      <section className="wrap ch-hero" aria-labelledby="ch-title">
        <div className="ch-hero-copy">
          <p className="kicker">The 24-hour redesign challenge</p>
          <MaskedLines
            lines={challenge.headline.split(/(?<=,)\s+|(?<=website)\s+/)}
            className="display ch-title"
          />
          <p className="lede">{challenge.intro}</p>
          <div className="hero-actions">
            <a href="#challenge-form" className="btn btn-primary" onKeyDown={onKey}>
              {challenge.cta} <ArrowDown aria-hidden="true" />
            </a>
            <a href="#how-it-works" className="btn btn-ghost">
              How it works
            </a>
          </div>
          <p className="ch-terms">{challenge.terms}</p>
        </div>
        <RedesignInProgress />
      </section>

      <section className="section wrap" aria-labelledby="compare-title">
        <Reveal className="section-head">
          <h2 id="compare-title" className="h-section">
            Same business. A clearer first impression.
          </h2>
          <p>
            Drag the handle to compare a typical dated homepage with the kind of concept you
            receive.
          </p>
        </Reveal>
        <Comparison />
      </section>

      <section id="how-it-works" className="section wrap" aria-labelledby="how-title">
        <Reveal className="section-head">
          <h2 id="how-title" className="h-section">
            How the challenge works
          </h2>
          <p>{challenge.terms}</p>
        </Reveal>
        <ol className="ch-steps">
          {challenge.steps.map((s, i) => (
            <Reveal as="li" key={s.title} delay={i * 0.06} className={i === 2 ? "is-clock" : ""}>
              <span className="ch-step-n mono">{String(i + 1).padStart(2, "0")}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
              {i === 2 && (
                <span className="ch-clock-note mono">
                  timer starts · pauses while waiting on you
                </span>
              )}
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="section wrap ch-scope" aria-labelledby="scope-title">
        <h2 id="scope-title" className="h-section">
          What’s included
        </h2>
        <div className="ch-scope-grid">
          <div>
            <h3>Included</h3>
            <ul className="check-list">
              {challenge.included.map((x) => (
                <li key={x}>
                  <Check aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3>Not included</h3>
            <ul className="cross-list">
              {challenge.excluded.map((x) => (
                <li key={x}>
                  <X aria-hidden="true" />
                  {x}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="ch-scope-note">
          A redesign concept is a direction you can see and click through. It is not a complete
          production migration — that becomes a separate, scoped project if you want to go ahead.
        </p>
      </section>

      <section className="section wrap ch-why" aria-labelledby="why-title">
        <Reveal className="section-head">
          <h2 id="why-title" className="h-section">
            {challenge.whyTitle}
          </h2>
          <p>Led by {site.founder}, a full-stack engineer working with clients worldwide.</p>
        </Reveal>
        <ul className="principles">
          {challenge.why.map((w, i) => (
            <Reveal as="li" key={w.title} delay={i * 0.06}>
              <h3>{w.title}</h3>
              <p>{w.body}</p>
            </Reveal>
          ))}
        </ul>
      </section>

      <section
        id="challenge-form"
        className="section wrap ch-form-section"
        aria-labelledby="form-title"
      >
        <div className="ch-form-head">
          <h2 id="form-title" className="h-section">
            Start your challenge
          </h2>
          <p className="body-copy">
            Every request is read by a person. You’ll get an email confirming whether we can take it
            on.
          </p>
        </div>
        <ChallengeForm />
      </section>

      <Faq />

      <section className="section wrap ch-final" aria-labelledby="final-title">
        <h2 id="final-title" className="display ch-final-title">
          {challenge.finalTitle}
        </h2>
        <p className="lede">{challenge.finalBody}</p>
        <a href="#challenge-form" className="btn btn-primary">
          {challenge.cta} <ArrowDown aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
