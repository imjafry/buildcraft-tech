import { z } from "zod";
export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100, "Name is too long."),
  email: z.string().trim().email("Enter a valid email address.").max(255),
  company: z.string().trim().max(120, "Company name is too long."),
  projectType: z.string().min(1, "Choose the service you need.").max(100),
  budget: z.string().min(1, "Choose a budget range.").max(50),
  timeline: z.string().min(1, "Choose a timeline.").max(50),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters).")
    .max(5000, "Please keep the description under 5000 characters."),
  website: z.string().max(0),
});
export type Inquiry = z.infer<typeof inquirySchema>;
export const emptyInquiry: Inquiry = {
  name: "",
  email: "",
  company: "",
  projectType: "",
  budget: "",
  timeline: "",
  message: "",
  website: "",
};
