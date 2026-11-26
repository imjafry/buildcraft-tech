import type { Inquiry } from "./inquiry";

export type SubmissionResult = { ok: true } | { ok: false; error: string };

/** Any delivery channel (Web3Forms today, a database later) implements this. */
export interface InquirySubmitter {
  submit: (inquiry: Inquiry) => Promise<SubmissionResult>;
}

// Web3Forms access keys are public by design; they only deliver to the owner's email.
const WEB3FORMS_PUBLIC_ACCESS_KEY = "8322789a-3cef-4a18-a3d6-634b37a42cfd";
const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";

export function buildWeb3FormsPayload(inquiry: Inquiry, accessKey: string) {
  return {
    access_key: accessKey,
    subject: `New project inquiry from ${inquiry.name}`,
    from_name: "Studio website",
    replyto: inquiry.email,
    name: inquiry.name,
    email: inquiry.email,
    company: inquiry.company || "—",
    service: inquiry.projectType,
    budget: inquiry.budget,
    timeline: inquiry.timeline,
    message: inquiry.message,
    botcheck: inquiry.website,
  };
}

export const web3FormsSubmitter: InquirySubmitter = {
  async submit(inquiry) {
    const accessKey =
      (import.meta.env["VITE_WEB3FORMS_ACCESS_KEY"] as string | undefined) ??
      WEB3FORMS_PUBLIC_ACCESS_KEY;
    if (!accessKey)
      return {
        ok: false,
        error: "The contact form isn't configured yet. Please email us directly.",
      };
    try {
      const response = await fetch(WEB3FORMS_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(buildWeb3FormsPayload(inquiry, accessKey)),
      });
      const result = (await response.json().catch(() => null)) as { success?: boolean } | null;
      if (response.ok && result?.success) return { ok: true };
      return { ok: false, error: "We couldn't send your inquiry. Please try again in a moment." };
    } catch {
      return { ok: false, error: "Network error — check your connection and try again." };
    }
  },
};

/** Sends any flat set of fields through Web3Forms (fallback delivery when the database is not configured). */
export async function sendWeb3Forms(
  subject: string,
  replyTo: string,
  fields: Record<string, string>,
): Promise<SubmissionResult> {
  const accessKey =
    (import.meta.env["VITE_WEB3FORMS_ACCESS_KEY"] as string | undefined) ??
    WEB3FORMS_PUBLIC_ACCESS_KEY;
  try {
    const response = await fetch(WEB3FORMS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: accessKey,
        subject,
        from_name: "BuildCraft website",
        replyto: replyTo,
        ...fields,
      }),
    });
    const result = (await response.json().catch(() => null)) as { success?: boolean } | null;
    if (response.ok && result?.success) return { ok: true };
    return { ok: false, error: "We couldn't send your request. Please try again in a moment." };
  } catch {
    return { ok: false, error: "Network error — check your connection and try again." };
  }
}

/** Fingerprint used to block re-sending an identical inquiry in the same session. */
export function inquiryFingerprint(inquiry: Inquiry) {
  return [inquiry.email, inquiry.projectType, inquiry.budget, inquiry.message]
    .map((v) => v.trim().toLowerCase())
    .join("|");
}
