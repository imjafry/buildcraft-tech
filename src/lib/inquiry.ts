import { z } from "zod";
export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name."),
  email: z.string().email("Enter a valid email address."),
  projectType: z.string().min(1, "Choose a project type."),
  budget: z.string().min(1, "Choose a budget range."),
  timeline: z.string().min(1, "Choose a timeline."),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters)."),
  website: z.string().max(0),
});
export type Inquiry = z.infer<typeof inquirySchema>;
export const emptyInquiry: Inquiry = {
  name: "",
  email: "",
  projectType: "",
  budget: "",
  timeline: "",
  message: "",
  website: "",
};
