import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { Link } from "@tanstack/react-router";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  FileText,
  Loader2,
  Mail,
  Minus,
  Paperclip,
  Plus,
  X,
} from "lucide-react";
import { useSite } from "./site-context";
import { MaskedLines, Reveal, useHydrated } from "./motion";
import { Field, FormNotice } from "./contact";
import { ScrollPreview } from "./scroll-preview";
import { fullPreviews } from "@/data/full-previews";
import {
  attachmentRules,
  challengeSchema,
  emptyChallenge,
  safeFileName,
  validateAttachment,
  type ChallengeInput,
} from "@/lib/challenge";
import { submitChallenge } from "@/lib/forms.functions";
import { getAttribution } from "@/lib/attribution";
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
type Phase = "idle" | "sending" | "uploading";

function ChallengeForm() {
  const { challenge } = useSite();
  const [form, setForm] = useState<ChallengeInput>(emptyChallenge);
  const [errors, setErrors] = useState<Partial<Record<keyof ChallengeInput, string>>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [submitError, setSubmitError] = useState("");
  const [notice, setNotice] = useState("");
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
    setNotice("");
    setPhase("sending");
    try {
      const outcome = await submitChallenge({
        data: {
          ...parsed.data,
          website: form.website,
          startedAt: startedAt.current,
          attribution: getAttribution(),
        },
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
      const reference =
        outcome.reference && outcome.reference !== "BC-RECEIVED"
          ? ` Reference ${outcome.reference}.`
          : "";
      const email = parsed.data.email;
      setForm(emptyChallenge);
      setFiles([]);
      setErrors({});
      setFileError("");
      setPhase("idle");
      setNotice(
        `Request received.${reference} We’ll review your website and email ${email} to confirm whether we can take it on.${uploadNote ? ` ${uploadNote}` : ""}`,
      );
      toast.success("Request received. We’ll confirm by email.");
      trackEvent("generate_lead", { form_name: "24_hour_challenge" });
    } catch (error) {
      setPhase("idle");
      setSubmitError(
        error instanceof Error ? error.message : "We couldn’t send your request. Please try again.",
      );
    }
  };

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
      <FormNotice message={notice} />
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
    <section className="wrap challenge-faq" aria-labelledby="faq-title">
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

/* ---------- Hero stage: the rebuild, a real project on a phone, and the clock ---------- */
function HeroStage() {
  const { projects } = useSite();
  const reduced = useReducedMotion();
  const hydrated = useHydrated();
  // Parallax is applied only after hydration so server and client markup match.
  const parallax = hydrated && !reduced;
  const stage = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: stage, offset: ["start end", "end start"] });
  const yBrowser = useTransform(scrollYProgress, [0, 1], [30, -30]);
  const yPhone = useTransform(scrollYProgress, [0, 1], [90, -90]);
  const yClock = useTransform(scrollYProgress, [0, 1], [-20, 50]);
  const phoneProject = [...projects]
    .sort((a, b) => Number(b.featured) - Number(a.featured))
    .find((p) => fullPreviews[p.slug]?.mobile);
  const mobile = phoneProject ? fullPreviews[phoneProject.slug]?.mobile : undefined;
  return (
    <div className="ch-stage" ref={stage}>
      <motion.div className="ch-stage-browser" style={parallax ? { y: yBrowser } : undefined}>
        <RedesignInProgress />
      </motion.div>
      {phoneProject && mobile && (
        <motion.figure className="ch-stage-phone" style={parallax ? { y: yPhone } : undefined}>
          <div className="ch-phone">
            <span className="ch-phone-notch" aria-hidden="true" />
            <div className="ch-phone-screen">
              <img
                src={mobile}
                alt={`${phoneProject.title} on a phone`}
                width={520}
                height={1125}
                loading="eager"
                decoding="async"
              />
            </div>
          </div>
          <figcaption className="mono">{phoneProject.title}</figcaption>
        </motion.figure>
      )}
      <motion.div
        className="ch-stage-clock"
        style={parallax ? { y: yClock } : undefined}
        aria-hidden="true"
      >
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="20" />
          <circle cx="24" cy="24" r="20" className="ch-stage-clock-arc" pathLength={100} />
        </svg>
        <span>
          <strong>24h</strong>
          <small className="mono">after acceptance</small>
        </span>
      </motion.div>
    </div>
  );
}

/* ---------- Showcase: real projects, full pages scrolling on hover ---------- */
const SHOWCASE_INITIAL = 6;

function Showcase() {
  const { projects } = useSite();
  const [all, setAll] = useState(false);
  const firstNew = useRef<HTMLAnchorElement>(null);
  if (!projects.length) return null;
  const sorted = [...projects].sort((a, b) => Number(b.featured) - Number(a.featured));
  const list = all ? sorted : sorted.slice(0, SHOWCASE_INITIAL);
  const rest = sorted.length - SHOWCASE_INITIAL;
  return (
    <section id="work-showcase" className="ch-showcase" aria-labelledby="showcase-title">
      <div className="wrap">
        <Reveal className="ch-head">
          <p className="ch-eyebrow mono">Proof / {String(sorted.length).padStart(2, "0")} sites</p>
          <h2 id="showcase-title" className="h-section">
            See the standard before you send yours.
          </h2>
          <p className="body-copy">
            Websites designed and built by BuildCraft. Hover a frame to scroll the whole page — on a
            phone, each one scrolls as you reach it. Open any project for the full case study.
          </p>
        </Reveal>
        <ol className="ch-show-grid">
          {list.map((p, i) => (
            <li key={p.id} className="ch-show-item">
              <Link
                to="/work/$slug"
                params={{ slug: p.slug }}
                className="ch-show-link"
                ref={i === SHOWCASE_INITIAL ? firstNew : undefined}
              >
                <ScrollPreview
                  project={p}
                  sizes="(max-width: 760px) 100vw, (max-width: 1100px) 50vw, 58vw"
                />
                <div className="ch-show-copy">
                  <span className="ch-show-n mono" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="ch-show-title">{p.title}</h3>
                  <p className="ch-show-meta">{[p.category, p.year].filter(Boolean).join(" · ")}</p>
                  <ArrowUpRight className="ch-show-arrow" aria-hidden="true" />
                </div>
              </Link>
            </li>
          ))}
        </ol>
        {rest > 0 && (
          <div className="ch-show-more">
            <button
              type="button"
              className="btn btn-ghost"
              aria-expanded={all}
              aria-controls="work-showcase"
              onClick={() => {
                const next = !all;
                setAll(next);
                if (next)
                  requestAnimationFrame(() => firstNew.current?.focus({ preventScroll: true }));
                else
                  document
                    .getElementById("work-showcase")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {all ? (
                <>
                  Show fewer <Minus aria-hidden="true" />
                </>
              ) : (
                <>
                  Show all {sorted.length} projects <Plus aria-hidden="true" />
                </>
              )}
            </button>
            <Link to="/work" className="btn btn-quiet">
              Browse case studies <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

/* ---------- The clock: steps advance a 24-hour dial as you scroll ---------- */
const DIAL_STATES = [
  { progress: 0, label: "Not started", note: "You send the site" },
  { progress: 0, label: "Not started", note: "We review the brief" },
  { progress: 0.66, label: "Running", note: "Pauses if we wait on you" },
  { progress: 1, label: "Delivered", note: "Private preview link" },
];

function ClockSteps() {
  const { challenge } = useSite();
  const [active, setActive] = useState(0);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset["step"]));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    for (const el of items.current) if (el) io.observe(el);
    return () => io.disconnect();
  }, [challenge.steps.length]);
  const state = DIAL_STATES[Math.min(active, DIAL_STATES.length - 1)] ?? DIAL_STATES[0]!;
  const ticks = Array.from({ length: 24 }, (_, i) => i);
  return (
    <section id="how-it-works" className="ch-clock" aria-labelledby="how-title">
      <div className="wrap ch-clock-grid">
        <div className="ch-clock-aside">
          <p className="ch-eyebrow mono">How it works</p>
          <h2 id="how-title" className="h-section">
            The clock starts when you’re ready.
          </h2>
          <div
            className="ch-dial"
            style={{ "--p": state.progress } as CSSProperties}
            data-state={state.label.toLowerCase().replace(/\s+/g, "-")}
            aria-hidden="true"
          >
            <svg viewBox="0 0 260 260">
              {ticks.map((t) => (
                <line
                  key={t}
                  x1="130"
                  y1="12"
                  x2="130"
                  y2={t % 6 === 0 ? "30" : "22"}
                  transform={`rotate(${t * 15} 130 130)`}
                  className={t / 24 < state.progress ? "on" : ""}
                />
              ))}
              <circle cx="130" cy="130" r="96" className="ch-dial-track" />
              <circle cx="130" cy="130" r="96" className="ch-dial-arc" pathLength={100} />
            </svg>
            <div className="ch-dial-face">
              <strong>{Math.round(state.progress * 24)}h</strong>
              <span className="mono">{state.label}</span>
              <small>{state.note}</small>
            </div>
          </div>
        </div>
        <ol className="ch-clock-steps">
          {challenge.steps.map((s, i) => (
            <li
              key={s.title}
              ref={(el) => {
                items.current[i] = el;
              }}
              data-step={i}
              data-active={active === i || undefined}
              data-done={active > i || undefined}
            >
              <span className="ch-clock-n mono">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
                {i === 2 && (
                  <span className="ch-clock-note mono">
                    timer starts · pauses while waiting on you
                  </span>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ---------- Mobile: a slim call to action once the hero has scrolled away ---------- */
function MobileCta({ label }: { label: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const hero = document.getElementById("ch-hero");
    const form = document.getElementById("challenge-form");
    if (!hero || !form || !("IntersectionObserver" in window)) return;
    const seen = { hero: true, form: false };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) seen.hero = e.isIntersecting;
        if (e.target === form) seen.form = e.isIntersecting;
      }
      setShow(!seen.hero && !seen.form);
    });
    io.observe(hero);
    io.observe(form);
    return () => io.disconnect();
  }, []);
  return (
    <div className="ch-mobile-cta" data-show={show || undefined} aria-hidden={!show}>
      <a href="#challenge-form" className="btn btn-primary" tabIndex={show ? 0 : -1}>
        {label} <ArrowDown aria-hidden="true" />
      </a>
    </div>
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
  const facts = [
    { k: "24h", v: "Design window once your brief is accepted" },
    { k: "Homepage", v: "Redesigned concept for desktop and mobile" },
    { k: "Private", v: "Preview link, shared only with you" },
    { k: "Human", v: "Every request read and answered by a person" },
  ];
  return (
    <div className="challenge">
      <section id="ch-hero" className="ch-hero" aria-labelledby="ch-title">
        <span className="ch-hero-numeral" aria-hidden="true">
          24
        </span>
        <div className="wrap ch-hero-grid">
          <div className="ch-hero-copy">
            <p className="ch-badge">
              <span className="ch-badge-dot" aria-hidden="true" />
              The 24-hour redesign challenge
            </p>
            <MaskedLines
              id="ch-title"
              lines={challenge.headline.split(/(?<=,)\s+|(?<=website)\s+/)}
              className="display ch-title"
            />
            <p className="lede">{challenge.intro}</p>
            <div className="hero-actions">
              <a href="#challenge-form" className="btn btn-primary" onKeyDown={onKey}>
                {challenge.cta} <ArrowDown aria-hidden="true" />
              </a>
              <a href="#work-showcase" className="btn btn-ghost">
                See real projects
              </a>
            </div>
            <p className="ch-terms">{challenge.terms}</p>
          </div>
          <HeroStage />
        </div>
        <ul className="wrap ch-facts" aria-label="What the challenge includes">
          {facts.map((f, i) => (
            <Reveal as="li" key={f.k} delay={i * 0.06}>
              <strong>{f.k}</strong>
              <span>{f.v}</span>
            </Reveal>
          ))}
        </ul>
      </section>

      <Showcase />

      <ClockSteps />

      <section className="ch-compare-section" aria-labelledby="compare-title">
        <div className="wrap">
          <Reveal className="ch-head ch-head-split">
            <h2 id="compare-title" className="h-section">
              Same business. A clearer first impression.
            </h2>
            <p className="body-copy">
              Drag the handle to compare a typical dated homepage with the kind of concept you
              receive.
            </p>
          </Reveal>
          <Comparison />
        </div>
      </section>

      <section className="ch-scope" aria-labelledby="scope-title">
        <div className="wrap ch-scope-inner">
          <Reveal className="ch-scope-head">
            <p className="ch-eyebrow mono">Scope</p>
            <h2 id="scope-title" className="h-section">
              What’s included
            </h2>
            <p className="ch-scope-note">
              The free concept is a redesigned homepage you can see and click through. If you like
              it, the complete functional website (with database) is built in 2 days after contract
              confirmation, as a separate paid project — the items below are part of that build.
            </p>
          </Reveal>
          <div className="ch-scope-cols">
            <Reveal className="ch-scope-col is-in">
              <h3>Included</h3>
              <ul>
                {challenge.included.map((x) => (
                  <li key={x}>
                    <Check aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
            </Reveal>
            <Reveal className="ch-scope-col is-out" delay={0.08}>
              <h3>Not included</h3>
              <ul>
                {challenge.excluded.map((x) => (
                  <li key={x}>
                    <X aria-hidden="true" />
                    {x}
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="ch-why" aria-labelledby="why-title">
        <div className="wrap">
          <Reveal className="ch-head ch-head-split">
            <h2 id="why-title" className="h-section">
              {challenge.whyTitle}
            </h2>
            <p className="body-copy">
              Led by {site.founder.trim()}, a full-stack engineer working with clients worldwide.
            </p>
          </Reveal>
          <ol className="ch-why-list">
            {challenge.why.map((w, i) => (
              <Reveal as="li" key={w.title} delay={i * 0.06}>
                <span className="ch-why-n mono">{String(i + 1).padStart(2, "0")}</span>
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section id="challenge-form" className="ch-form-section" aria-labelledby="form-title">
        <div className="wrap ch-form-grid">
          <div className="ch-form-head">
            <p className="ch-eyebrow mono">Your turn</p>
            <h2 id="form-title" className="h-section">
              Start your challenge
            </h2>
            <p className="body-copy">
              Every request is read by a person. You’ll get an email confirming whether we can take
              it on.
            </p>
            <ol className="ch-next">
              {challenge.steps.slice(1).map((s, i) => (
                <li key={s.title}>
                  <span className="mono">{String(i + 2).padStart(2, "0")}</span>
                  {s.title}
                </li>
              ))}
            </ol>
            {site.email && (
              <a className="ch-direct" href={`mailto:${site.email}`}>
                <Mail aria-hidden="true" />
                <span>
                  Prefer email?
                  <strong>{site.email}</strong>
                </span>
              </a>
            )}
          </div>
          <ChallengeForm />
        </div>
      </section>

      <Faq />

      <section className="ch-final" aria-labelledby="final-title">
        <div className="wrap ch-final-inner">
          <h2 id="final-title" className="display ch-final-title">
            {challenge.finalTitle}
          </h2>
          <div className="ch-final-side">
            <p>{challenge.finalBody}</p>
            <a href="#challenge-form" className="btn ch-final-btn">
              {challenge.cta} <ArrowDown aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <MobileCta label={challenge.cta} />
    </div>
  );
}
