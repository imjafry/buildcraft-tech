import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { emptyInquiry, inquirySchema, type Inquiry } from "@/lib/inquiry";
import { inquiryFingerprint, web3FormsSubmitter } from "@/lib/inquiry-submission";
import { submitInquiry } from "@/lib/forms.functions";
import { getAttribution } from "@/lib/attribution";
import { trackEvent } from "@/lib/consent";
import {
  inquiryBudgetOptions,
  inquiryServiceOptions,
  inquiryTimelineOptions,
} from "@/data/defaults";
import { useSite } from "./site-context";
import { MaskedLines, easeOut } from "./motion";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="field" data-invalid={error ? true : undefined}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function FormNotice({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!message) return;
    ref.current?.focus();
    ref.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [message]);
  if (!message) return null;
  return (
    <div className="form-alert" role="alert" tabIndex={-1} ref={ref}>
      <Check aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

const steps = [
  { label: "You", fields: ["name", "email", "company"] },
  { label: "Your project", fields: ["projectType", "budget", "timeline"] },
  { label: "The details", fields: ["message"] },
] as const;

export function ContactPage({ service }: { service?: string | undefined }) {
  const { site } = useSite();
  const reduced = useReducedMotion();
  const matched = inquiryServiceOptions.find(
    (o) => service && o.toLowerCase().startsWith(service.toLowerCase().slice(0, 8)),
  );
  const [form, setForm] = useState<Inquiry>({ ...emptyInquiry, projectType: matched ?? "" });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Partial<Record<keyof Inquiry, string>>>({});
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [submitError, setSubmitError] = useState("");
  const startedAt = useRef(Date.now());
  const sent = useRef(new Set<string>());
  const formRef = useRef<HTMLFormElement>(null);
  const change = (key: keyof Inquiry, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const err = (key: keyof Inquiry) => errors[key];
  const aria = (key: keyof Inquiry) => ({
    "aria-invalid": err(key) ? true : undefined,
    "aria-describedby": err(key) ? `${key}-error` : undefined,
  });

  const next = async () => {
    const result = inquirySchema.safeParse(form);
    const current: Partial<Record<keyof Inquiry, string>> = {};
    if (!result.success)
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof Inquiry;
        if ((steps[step]?.fields as readonly string[]).includes(key) && !current[key])
          current[key] = issue.message;
      }
    setErrors(current);
    if (Object.keys(current).length) {
      formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
      return;
    }
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    if (!result.success || sending) return;
    const fingerprint = inquiryFingerprint(result.data);
    if (sent.current.has(fingerprint)) {
      setSubmitError("This inquiry has already been sent.");
      return;
    }
    setSending(true);
    setSubmitError("");
    setNotice("");
    try {
      const outcome = await submitInquiry({
        data: {
          ...result.data,
          website: form.website,
          startedAt: startedAt.current,
          attribution: getAttribution(),
        },
      });
      if (!outcome.ok) throw new Error(outcome.error);
      // Email the studio through Web3Forms when the server didn't send a notification itself.
      if (!outcome.emailed) {
        const mail = await web3FormsSubmitter.submit(result.data);
        if (!mail.ok && !outcome.stored) throw new Error(mail.error);
      }
      sent.current.add(fingerprint);
      const first = result.data.name.split(" ")[0];
      setForm({ ...emptyInquiry, projectType: matched ?? "" });
      setStep(0);
      setErrors({});
      setNotice(
        `Inquiry sent. Thanks, ${first}. We’ll reply by email at ${result.data.email}.`,
      );
      toast.success("Inquiry sent. We’ll reply by email.");
      // Counted only after the inquiry was accepted by the server or delivered by email.
      trackEvent("generate_lead", { form_name: "project_inquiry" });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "We couldn’t send your inquiry. Please try again.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <header className="wrap page-intro">
        <MaskedLines lines={["Start a", "project."]} className="display" />
      </header>
      <section className="wrap contact-grid">
        <div className="contact-aside">
          <h2 className="h-block">A good product starts with a conversation.</h2>
          <p className="body-copy">
            Tell us what you are building, who it is for and when you need it. You will hear back
            from the engineer who would build it.
          </p>
          <dl className="contact-facts">
            <div>
              <dt>Based in</dt>
              <dd>{site.location}</dd>
            </div>
            <div>
              <dt>Working with</dt>
              <dd>Clients worldwide</dd>
            </div>
            {site.email && (
              <div>
                <dt>Email</dt>
                <dd>
                  <a className="text-link" href={`mailto:${site.email}`}>
                    {site.email}
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <ul className="social-row">
            {site.socials.map((s) => (
              <li key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer">
                  {s.label} <ArrowUpRight aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
          <p className="contact-alt">
            Want to see what we would do with your current site first?{" "}
            <Link to="/24-hour-challenge" className="text-link">
              Try the 24-hour challenge
            </Link>
            .
          </p>
        </div>
        <div className="contact-form-wrap">
            <form
              ref={formRef}
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                void next();
              }}
              aria-label="Project inquiry"
            >
              <FormNotice message={notice} />
              <ol className="form-steps" aria-label="Form progress">
                {steps.map((s, i) => (
                  <li
                    key={s.label}
                    aria-current={step === i ? "step" : undefined}
                    data-done={i < step || undefined}
                  >
                    <span className="mono">{String(i + 1).padStart(2, "0")}</span>
                    {s.label}
                  </li>
                ))}
              </ol>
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
              <AnimatePresence mode="wait" initial={false}>
                <motion.fieldset
                  key={step}
                  className="form-step"
                  initial={reduced ? false : { opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, x: -24 }}
                  transition={{ duration: 0.35, ease: easeOut }}
                >
                  <legend className="sr-only">{steps[step]?.label}</legend>
                  {step === 0 && (
                    <>
                      <Field id="name" label="Your name" error={err("name")}>
                        <input
                          id="name"
                          autoComplete="name"
                          value={form.name}
                          onChange={(e) => change("name", e.target.value)}
                          {...aria("name")}
                        />
                      </Field>
                      <Field id="email" label="Email address" error={err("email")}>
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
                      <Field id="company" label="Company (optional)" error={err("company")}>
                        <input
                          id="company"
                          autoComplete="organization"
                          value={form.company}
                          onChange={(e) => change("company", e.target.value)}
                          {...aria("company")}
                        />
                      </Field>
                    </>
                  )}
                  {step === 1 && (
                    <>
                      <Field id="projectType" label="What do you need?" error={err("projectType")}>
                        <select
                          id="projectType"
                          value={form.projectType}
                          onChange={(e) => change("projectType", e.target.value)}
                          {...aria("projectType")}
                        >
                          <option value="">Choose a service</option>
                          {inquiryServiceOptions.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      </Field>
                      <Field id="budget" label="Estimated budget" error={err("budget")}>
                        <select
                          id="budget"
                          value={form.budget}
                          onChange={(e) => change("budget", e.target.value)}
                          {...aria("budget")}
                        >
                          <option value="">Choose a range</option>
                          {inquiryBudgetOptions.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      </Field>
                      <Field id="timeline" label="Timeline" error={err("timeline")}>
                        <select
                          id="timeline"
                          value={form.timeline}
                          onChange={(e) => change("timeline", e.target.value)}
                          {...aria("timeline")}
                        >
                          <option value="">Choose a timeline</option>
                          {inquiryTimelineOptions.map((o) => (
                            <option key={o}>{o}</option>
                          ))}
                        </select>
                      </Field>
                    </>
                  )}
                  {step === 2 && (
                    <Field
                      id="message"
                      label="Tell us about the project"
                      hint="Goals, users, must-have features, links — whatever helps."
                      error={err("message")}
                    >
                      <textarea
                        id="message"
                        rows={7}
                        value={form.message}
                        onChange={(e) => change("message", e.target.value)}
                        {...aria("message")}
                      />
                    </Field>
                  )}
                </motion.fieldset>
              </AnimatePresence>
              {submitError && (
                <p className="form-error" role="alert">
                  {submitError}
                </p>
              )}
              <div className="form-actions">
                {step > 0 && (
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={sending}
                    onClick={() => setStep(step - 1)}
                  >
                    <ArrowLeft aria-hidden="true" /> Back
                  </button>
                )}
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={sending}
                  aria-busy={sending}
                >
                  {sending ? (
                    <>
                      <Loader2 className="spin" aria-hidden="true" /> Sending…
                    </>
                  ) : (
                    <>
                      {step === 2 ? "Send inquiry" : "Continue"} <ArrowRight aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
              <p className="form-note">
                By sending this form you agree that we use your details to reply. See the{" "}
                <Link to="/privacy" className="text-link">
                  privacy policy
                </Link>
                .
              </p>
            </form>
        </div>
      </section>
    </>
  );
}
