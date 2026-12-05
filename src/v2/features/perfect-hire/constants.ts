/**
 * @file Perfect Hire static data: the intake examples and the guided question
 *   flow, plus the ordered package sections for the results view.
 * @layer feature:perfect-hire (data)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Pure, dependency-light constants shared by the form and the results view.
 * The question `id`s map 1:1 to the edge function payload keys, so keep them in
 * sync with the service (see `api.ts`).
 */
import type { HirePackageContent } from "./api";

/** Minimum characters required in the intake description. */
export const MIN_DESCRIPTION_LENGTH = 10;

/** Example prompts shown under the intake field to seed the description. */
export const INTAKE_EXAMPLES: readonly string[] = [
  "I'm drowning in emails and calendar stuff",
  "Need someone to manage my social media",
  "I need video editing help for YouTube",
  "My website needs updates but I don't know WordPress",
  "Need customer service support",
];

/** One question in the guided intake flow. */
export interface HireQuestion {
  /** Answer key (matches an edge payload field). */
  readonly id: "hours" | "experience" | "budget" | "goal";
  /** Question label. */
  readonly question: string;
  /** Selectable canned options (omit for free-text-only questions). */
  readonly options?: readonly string[];
  /** Placeholder for the free-text field. */
  readonly placeholder: string;
}

/** The ordered questions asked after the free-text intake. */
export const HIRE_QUESTIONS: readonly HireQuestion[] = [
  {
    id: "hours",
    question: "How many hours per week do you need help?",
    options: [
      "5-10 hours (light support)",
      "10-20 hours (part-time)",
      "20-40 hours (full-time)",
      "40+ hours (dedicated role)",
      "Not sure yet",
    ],
    placeholder: "Describe your needs in your own words...",
  },
  {
    id: "experience",
    question: "What experience level are you looking for?",
    options: [
      "Entry level (I can train them)",
      "Mid-level (hit the ground running)",
      "Senior (expert who can guide me)",
      "Not sure / flexible",
    ],
    placeholder: "Tell me more about the experience level you need...",
  },
  {
    id: "budget",
    question: "What's your monthly budget range for this role?",
    options: [
      "$500-$1,000/month",
      "$1,000-$2,000/month",
      "$2,000-$3,500/month",
      "$3,500+/month",
      "Not sure / flexible",
    ],
    placeholder: "Or specify your budget range...",
  },
  {
    id: "goal",
    question: "What's the main outcome you're hoping for with this hire?",
    placeholder:
      "e.g., Free up 10 hours/week, grow Instagram to 10k followers, improve customer response time...",
  },
];

/** A renderable package section (title + the content key it reads). */
export interface HireSection {
  /** The {@link HirePackageContent} field this section renders. */
  readonly key: keyof HirePackageContent;
  /** Human-readable section heading. */
  readonly title: string;
}

/** The ordered sections shown on the results view. */
export const HIRE_SECTIONS: readonly HireSection[] = [
  { key: "jobPosting", title: "Job Posting" },
  { key: "whereToPost", title: "Where to Post" },
  { key: "sourcingStrategy", title: "Sourcing Strategy" },
  { key: "screeningProcess", title: "Application Screening" },
  { key: "interviewScript", title: "Interview Script" },
  { key: "testProject", title: "Test Project" },
  { key: "onboarding", title: "First Week Onboarding" },
  { key: "quickReference", title: "Quick Reference Card" },
];
