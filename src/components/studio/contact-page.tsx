import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ArrowLeft, Check, Paperclip, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { emptyInquiry, inquirySchema, type Inquiry } from "@/lib/inquiry";
import { inquiryFingerprint, web3FormsSubmitter } from "@/lib/inquiry-submission";
import { AnimatedHeading, Reveal } from "./motion";
import { Socials, ContactBand } from "./site-shell";
import { useCrm } from "./crm-provider";
export function ContactPage() {
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Inquiry>(emptyInquiry);
  const [errors, setErrors] = useState<Partial<Record<keyof Inquiry, string>>>({});
  const [files, setFiles] = useState<File[]>([]);
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const sendingRef = useRef(false);
  const sentFingerprints = useRef(new Set<string>());
  const { setLeads } = useCrm();
  const change = (key: keyof Inquiry, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const fields = [
    ["name", "email", "company"],
    ["projectType", "budget", "timeline"],
    ["message"],
  ] as const;
  const next = async () => {
    const result = inquirySchema.safeParse(form);
    const allErrors: Record<string, string> = {};
    if (!result.success)
      for (const issue of result.error.issues) {
        const key = String(issue.path[0]);
        if (fields[step]?.some((field) => field === key)) allErrors[key] = issue.message;
      }
    setErrors(allErrors);
    if (Object.keys(allErrors).length) return;
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    if (!result.success || sendingRef.current) return;
    if (form.website) {
      setDone(true);
      return;
    }
    const fingerprint = inquiryFingerprint(result.data);
    if (sentFingerprints.current.has(fingerprint)) {
      setSubmitError("This inquiry has already been sent.");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setSubmitError("");
    const outcome = await web3FormsSubmitter.submit(result.data);
    sendingRef.current = false;
    setSending(false);
    if (!outcome.ok) {
      setSubmitError(outcome.error);
      return;
    }
    sentFingerprints.current.add(fingerprint);
    setLeads((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        name: form.name,
        email: form.email,
        company: form.company,
        source: "Website",
        stage: "New",
        value: 0,
        probability: 0,
        followUp: "",
        notes: `${form.projectType} · ${form.budget} · ${form.timeline}\n${form.message}`,
        tags: [form.projectType],
        activities: ["Inquiry received from Website"],
        tasks: [],
        attachments: files.map((file) => file.name),
      },
    ]);
    setDone(true);
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ ...form, attachments: files.map((file) => file.name) }, null, 2)],
        { type: "application/json" },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "project-inquiry.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      <main id="main" className="public-page page-width">
        <p className="section-label">/ START A PROJECT</p>
        <AnimatedHeading className="page-title" lines={["Let's build."]} />
        <div className="contact-page-grid section-space">
          <div>
            <h2>
              A good product starts
              <br />
              with a conversation.
            </h2>
            <p className="page-summary">Based in Dhaka. Working worldwide.</p>
            <Socials />
          </div>
          <Reveal className="inquiry-form">
            {done ? (
              <div className="inquiry-success" role="status">
                <span className="success-check">
                  <Check />
                </span>
                <h2>Inquiry sent.</h2>
                <p>Thanks — we've received your project details and will reply by email.</p>
                <Button variant="studio" onClick={download}>
                  <Download />
                  Download your brief
                </Button>
                <Button variant="studioOutline" asChild>
                  <Link to="/admin/leads">
                    View inquiry in CRM <ArrowRight />
                  </Link>
                </Button>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  next();
                }}
                noValidate
              >
                <div className="form-steps">
                  {["You", "Your project", "The details"].map((label, index) => (
                    <span key={label} className={step === index ? "current" : ""}>
                      0{index + 1} / {label}
                    </span>
                  ))}
                </div>
                <div className="honeypot" aria-hidden="true">
                  <label>
                    Website
                    <input
                      value={form.website}
                      tabIndex={-1}
                      autoComplete="off"
                      onChange={(event) => change("website", event.target.value)}
                    />
                  </label>
                </div>
                {step === 0 && (
                  <>
                    <Field label="Your name" error={errors.name}>
                      <input
                        autoComplete="name"
                        value={form.name}
                        onChange={(event) => change("name", event.target.value)}
                      />
                    </Field>
                    <Field label="Email address" error={errors.email}>
                      <input
                        type="email"
                        autoComplete="email"
                        value={form.email}
                        onChange={(event) => change("email", event.target.value)}
                      />
                    </Field>
                    <Field label="Company name (optional)" error={errors.company}>
                      <input
                        autoComplete="organization"
                        value={form.company}
                        onChange={(event) => change("company", event.target.value)}
                      />
                    </Field>
                  </>
                )}
                {step === 1 && (
                  <>
                    <Field label="Project type" error={errors.projectType}>
                      <select
                        value={form.projectType}
                        onChange={(event) => change("projectType", event.target.value)}
                      >
                        <option value="">Select project type</option>
                        {[
                          "Web application",
                          "Dashboard & admin",
                          "E-commerce",
                          "APIs & backend",
                          "Something else",
                        ].map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Budget range" error={errors.budget}>
                      <select
                        value={form.budget}
                        onChange={(event) => change("budget", event.target.value)}
                      >
                        <option value="">Select a range</option>
                        {[
                          "Under $1,000",
                          "$1,000–$5,000",
                          "$5,000–$10,000",
                          "$10,000+",
                          "Let’s discuss",
                        ].map((option) => (
                          <option key={option}>{option}</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Timeline" error={errors.timeline}>
                      <select
                        value={form.timeline}
                        onChange={(event) => change("timeline", event.target.value)}
                      >
                        <option value="">Select timeline</option>
                        {["As soon as possible", "1–3 months", "3–6 months", "Flexible"].map(
                          (option) => (
                            <option key={option}>{option}</option>
                          ),
                        )}
                      </select>
                    </Field>
                  </>
                )}
                {step === 2 && (
                  <>
                    <Field label="Tell us about your project" error={errors.message}>
                      <textarea
                        rows={6}
                        value={form.message}
                        onChange={(event) => change("message", event.target.value)}
                      />
                    </Field>
                  </>
                )}
                {submitError && (
                  <p className="form-error" role="alert">
                    {submitError}
                  </p>
                )}
                <div className="form-actions">
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="studioOutline"
                      disabled={sending}
                      onClick={() => setStep(step - 1)}
                    >
                      <ArrowLeft />
                      Back
                    </Button>
                  )}
                  <Button type="submit" variant="studio" disabled={sending} aria-busy={sending}>
                    {sending ? (
                      <>
                        <Loader2 className="animate-spin" /> Sending…
                      </>
                    ) : (
                      <>
                        {step === 2 ? "Send inquiry" : "Continue"}
                        <ArrowRight />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </Reveal>
        </div>
      </main>
      <ContactBand />
    </>
  );
}
import type { ReactNode } from "react";
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="form-field">
      <label>
        <span>{label}</span>
        {children}
      </label>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
