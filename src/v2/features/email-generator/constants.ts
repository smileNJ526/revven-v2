/**
 * @file Email Generator static option lists + project defaults.
 * @layer feature:email-generator (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the page: the option
 * lists for every select (single source of truth) and the default project used
 * to seed a new brief. Mirrors the v1 tool's choices exactly so the edge
 * function receives the same values.
 */
import type {
  EmailFramework,
  EmailLength,
  EmailProjectInput,
  EmailTone,
  EmailType,
  PrimaryGoal,
  SubjectLineStyle,
} from "./api";

/** A labeled option for a select control. */
export interface Option<T extends string> {
  /** Value sent to the backend. */
  readonly value: T;
  /** Human-readable label. */
  readonly label: string;
}

/** Email types offered in the project form, in display order. */
export const EMAIL_TYPES: readonly Option<EmailType>[] = [
  { value: "cold_outreach", label: "Cold Outreach" },
  { value: "nurture", label: "Nurture Sequence" },
  { value: "sales", label: "Sales Email" },
  { value: "promotional", label: "Promotional" },
  { value: "newsletter", label: "Newsletter" },
  { value: "educational", label: "Educational" },
  { value: "re_engagement", label: "Re-engagement" },
  { value: "abandoned_cart", label: "Abandoned Cart" },
  { value: "follow_up", label: "Follow-up" },
  { value: "welcome", label: "Welcome Series" },
  { value: "launch", label: "Product Launch" },
  { value: "testimonial_request", label: "Testimonial Request" },
  { value: "webinar_invite", label: "Webinar Invite" },
];

/** Copywriting frameworks offered, in display order. */
export const FRAMEWORKS: readonly Option<EmailFramework>[] = [
  { value: "auto", label: "Auto Pick (AI chooses best framework)" },
  { value: "AIDA", label: "AIDA (Attention, Interest, Desire, Action)" },
  { value: "PAS", label: "PAS (Problem, Agitate, Solution)" },
  { value: "FAB", label: "FAB (Features, Advantages, Benefits)" },
  { value: "Before-After-Bridge", label: "Before-After-Bridge" },
  { value: "4Ps", label: "4Ps (Promise, Picture, Proof, Push)" },
  { value: "Story", label: "Story Formula" },
  { value: "QUEST", label: "QUEST (Qualify, Understand, Educate, Stimulate, Transition)" },
  { value: "PASTOR", label: "PASTOR (Problem, Amplify, Story, Transformation, Offer, Response)" },
  { value: "Star-Story-Solution", label: "Star-Story-Solution" },
  { value: "Custom", label: "Custom Approach" },
];

/** Primary goals offered, in display order. */
export const PRIMARY_GOALS: readonly Option<PrimaryGoal>[] = [
  { value: "click", label: "Get Click" },
  { value: "reply", label: "Get Reply" },
  { value: "purchase", label: "Drive Purchase" },
  { value: "book_call", label: "Book Call" },
  { value: "download", label: "Get Download" },
  { value: "register", label: "Get Registration" },
  { value: "educate", label: "Educate" },
  { value: "build_trust", label: "Build Trust" },
];

/** Tones offered, in display order. */
export const TONES: readonly EmailTone[] = [
  "Professional",
  "Conversational",
  "Friendly",
  "Authoritative",
  "Empathetic",
  "Urgent",
  "Educational",
  "Playful",
];

/** Email length options, in display order. */
export const EMAIL_LENGTHS: readonly EmailLength[] = [
  "Short (100-150 words)",
  "Medium (150-300 words)",
  "Long (300-500 words)",
];

/** Subject-line styles offered, in display order. */
export const SUBJECT_LINE_STYLES: readonly Option<SubjectLineStyle>[] = [
  { value: "Curiosity", label: "Curiosity" },
  { value: "Benefit", label: "Benefit-Driven" },
  { value: "Question", label: "Question" },
  { value: "Personalized", label: "Personalized" },
  { value: "Urgency", label: "Urgency" },
  { value: "Social_Proof", label: "Social Proof" },
  { value: "Number", label: "Number" },
  { value: "Controversial", label: "Controversial" },
];

/** Psychological triggers offered, in display order. */
export const PSYCHOLOGICAL_TRIGGERS: readonly Option<string>[] = [
  { value: "scarcity", label: "Scarcity" },
  { value: "urgency", label: "Urgency" },
  { value: "social_proof", label: "Social Proof" },
  { value: "authority", label: "Authority" },
  { value: "reciprocity", label: "Reciprocity" },
  { value: "consistency", label: "Consistency" },
  { value: "liking", label: "Liking/Similarity" },
  { value: "fomo", label: "FOMO (Fear of Missing Out)" },
  { value: "curiosity", label: "Curiosity Gap" },
  { value: "exclusivity", label: "Exclusivity" },
];

/** The starting brief for a brand-new project (matches the v1 form defaults). */
export const DEFAULT_PROJECT_INPUT: EmailProjectInput = {
  projectName: "",
  emailType: "cold_outreach",
  businessName: "",
  productService: "",
  targetAudience: "",
  primaryGoal: "click",
  secondaryGoal: "",
  framework: "auto",
  mainBenefit: "",
  painPoints: "",
  uniqueValue: "",
  proofElements: "",
  callToAction: "",
  urgencyElement: "",
  recipientName: "",
  companyName: "",
  recentActivity: "",
  personalTrigger: "",
  tone: "Professional",
  formalityLevel: 7,
  emotionalIntensity: 7,
  subjectLineStyle: "Benefit",
  subjectLineVariants: 5,
  emailLength: "Medium (150-300 words)",
  includePS: true,
  includeTestimonial: false,
  triggers: [],
  generateVariants: true,
  variantCount: 3,
  brandVoiceId: undefined,
};
