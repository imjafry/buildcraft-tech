import { z } from "zod";

const url = z
  .string()
  .trim()
  .min(4, "Enter your website address.")
  .max(500, "That address is too long.")
  .transform((value) => (/^https?:\/\//i.test(value) ? value : `https://${value}`))
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.hostname.includes(".");
    } catch {
      return false;
    }
  }, "Enter a valid website address, for example yourbusiness.com.");

export const challengeSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(255),
  company: z
    .string()
    .trim()
    .min(1, "Enter your company or business name.")
    .max(120, "Name is too long."),
  websiteUrl: url,
  industry: z.string().trim().min(2, "Choose your industry.").max(80),
  currentProblems: z
    .string()
    .trim()
    .min(10, "Describe what isn’t working (at least 10 characters).")
    .max(4000, "Please keep this under 4000 characters."),
  desiredImprovements: z
    .string()
    .trim()
    .min(10, "Describe what you want to improve (at least 10 characters).")
    .max(4000, "Please keep this under 4000 characters."),
  referenceSites: z.string().trim().max(2000, "Please keep this under 2000 characters."),
  additionalInfo: z.string().trim().max(4000, "Please keep this under 4000 characters."),
  consent: z.literal(true, {
    errorMap: () => ({ message: "Please confirm you agree before submitting." }),
  }),
  website: z.string().max(0),
});
export type ChallengeInput = z.input<typeof challengeSchema>;
export type ChallengeSubmission = z.output<typeof challengeSchema>;

export const emptyChallenge: ChallengeInput = {
  fullName: "",
  email: "",
  company: "",
  websiteUrl: "",
  industry: "",
  currentProblems: "",
  desiredImprovements: "",
  referenceSites: "",
  additionalInfo: "",
  consent: false as unknown as true,
  website: "",
};

export const attachmentRules = {
  maxFiles: 5,
  maxBytes: 10 * 1024 * 1024,
  types: ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"],
  accept: ".png,.jpg,.jpeg,.webp,.gif,.pdf",
};

export function validateAttachment(file: File): string | null {
  if (!attachmentRules.types.includes(file.type))
    return `${file.name}: only PNG, JPEG, WebP, GIF or PDF files.`;
  if (file.size > attachmentRules.maxBytes) return `${file.name}: files must be 10 MB or smaller.`;
  if (file.size === 0) return `${file.name}: the file is empty.`;
  return null;
}

export function safeFileName(name: string) {
  const dot = name.lastIndexOf(".");
  const base =
    (dot > 0 ? name.slice(0, dot) : name)
      .normalize("NFKD")
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "file";
  const ext =
    dot > 0
      ? name
          .slice(dot + 1)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "")
          .slice(0, 8)
      : "";
  return `${Date.now().toString(36)}-${base}${ext ? `.${ext}` : ""}`;
}

export const challengeStatuses = {
  new: "New",
  reviewing: "Reviewing",
  needs_info: "Needs information",
  rejected: "Declined",
  in_progress: "In progress",
  paused: "Paused",
  completed: "Completed",
  delivered: "Delivered",
  closed: "Closed",
} as const;
export type ChallengeStatus = keyof typeof challengeStatuses;
