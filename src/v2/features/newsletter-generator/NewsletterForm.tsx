/**
 * @file Newsletter Generator project form — presentational; owns only local
 *   input state and hands a complete brief to the page via `onSubmit`.
 * @layer feature:newsletter-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the project brief (name, audience, tone, defaults,
 * optional brand context and knowledge base) and calls `onSubmit` with a
 * complete {@link NewsletterProjectInput}. It never fetches or mutates — the page
 * owns the request lifecycle and passes `isPending` back down to disable submit.
 */
import { useEffect, useState, type SubmitEvent, type ReactElement } from "react";
import type {
  KnowledgeBaseOption,
  NewsletterDateRange,
  NewsletterProjectInput,
  NewsletterTone,
} from "./api";
import {
  DATE_RANGE_OPTIONS,
  DEFAULT_ARTICLE_COUNT,
  DEFAULT_DATE_RANGE,
  DEFAULT_TONE,
  TONE_OPTIONS,
} from "./constants";

/** Props for {@link NewsletterForm}. */
export interface NewsletterFormProps {
  /** True while a save request is in flight (disables submit). */
  isPending: boolean;
  /** The project to edit, or null to create a new one. */
  initialValue: NewsletterProjectInput | null;
  /** Knowledge bases the user can link (may be empty). */
  knowledgeBases: readonly KnowledgeBaseOption[];
  /** Called with the assembled brief when the form is submitted. */
  onSubmit: (input: NewsletterProjectInput) => void;
  /** Called when the user cancels the form. */
  onCancel: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

const EMPTY: NewsletterProjectInput = {
  projectName: "",
  newsletterName: "",
  industry: "",
  targetAudience: "",
  tone: DEFAULT_TONE,
  defaultArticles: DEFAULT_ARTICLE_COUNT,
  defaultDateRange: DEFAULT_DATE_RANGE,
  brandContext: "",
  kbId: "",
};

/** Controlled project form; required fields gate the submit button. */
export function NewsletterForm({
  isPending,
  initialValue,
  knowledgeBases,
  onSubmit,
  onCancel,
}: NewsletterFormProps): ReactElement {
  const [projectName, setProjectName] = useState(initialValue?.projectName ?? "");
  const [newsletterName, setNewsletterName] = useState(initialValue?.newsletterName ?? "");
  const [industry, setIndustry] = useState(initialValue?.industry ?? "");
  const [targetAudience, setTargetAudience] = useState(initialValue?.targetAudience ?? "");
  const [tone, setTone] = useState<NewsletterTone>(initialValue?.tone ?? DEFAULT_TONE);
  const [defaultArticles, setDefaultArticles] = useState(
    initialValue?.defaultArticles ?? DEFAULT_ARTICLE_COUNT,
  );
  const [defaultDateRange, setDefaultDateRange] = useState<NewsletterDateRange>(
    initialValue?.defaultDateRange ?? DEFAULT_DATE_RANGE,
  );
  const [brandContext, setBrandContext] = useState(initialValue?.brandContext ?? "");
  const [kbId, setKbId] = useState(initialValue?.kbId ?? "");

  useEffect(() => {
    const value = initialValue ?? EMPTY;
    setProjectName(value.projectName);
    setNewsletterName(value.newsletterName);
    setIndustry(value.industry);
    setTargetAudience(value.targetAudience);
    setTone(value.tone);
    setDefaultArticles(value.defaultArticles);
    setDefaultDateRange(value.defaultDateRange);
    setBrandContext(value.brandContext ?? "");
    setKbId(value.kbId ?? "");
  }, [initialValue]);

  const canSubmit =
    projectName.trim() !== "" &&
    newsletterName.trim() !== "" &&
    industry.trim() !== "" &&
    targetAudience.trim() !== "" &&
    !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onSubmit({
      projectName: projectName.trim(),
      newsletterName: newsletterName.trim(),
      industry: industry.trim(),
      targetAudience: targetAudience.trim(),
      tone,
      defaultArticles,
      defaultDateRange,
      brandContext: brandContext.trim() !== "" ? brandContext.trim() : undefined,
      kbId: kbId !== "" ? kbId : undefined,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Newsletter project"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="ng-project-name" className={LABEL_CLASS}>
          Project name <span className="text-destructive">*</span>
        </label>
        <input
          id="ng-project-name"
          name="projectName"
          type="text"
          value={projectName}
          onChange={(event) => {
            setProjectName(event.target.value);
          }}
          placeholder="e.g. Weekly Fintech Roundup"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="ng-newsletter-name" className={LABEL_CLASS}>
          Newsletter name <span className="text-destructive">*</span>
        </label>
        <input
          id="ng-newsletter-name"
          name="newsletterName"
          type="text"
          value={newsletterName}
          onChange={(event) => {
            setNewsletterName(event.target.value);
          }}
          placeholder="e.g. The Fintech Brief"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="ng-industry" className={LABEL_CLASS}>
          Industry / keywords <span className="text-destructive">*</span>
        </label>
        <input
          id="ng-industry"
          name="industry"
          type="text"
          value={industry}
          onChange={(event) => {
            setIndustry(event.target.value);
          }}
          placeholder="e.g. fintech, payments, banking"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="ng-audience" className={LABEL_CLASS}>
          Target audience <span className="text-destructive">*</span>
        </label>
        <input
          id="ng-audience"
          name="targetAudience"
          type="text"
          value={targetAudience}
          onChange={(event) => {
            setTargetAudience(event.target.value);
          }}
          placeholder="e.g. product leaders at early-stage startups"
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="ng-tone" className={LABEL_CLASS}>
            Tone
          </label>
          <select
            id="ng-tone"
            name="tone"
            value={tone}
            onChange={(event) => {
              setTone(event.target.value as NewsletterTone);
            }}
            className={FIELD_CLASS}
          >
            {TONE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="ng-date-range" className={LABEL_CLASS}>
            Default date range
          </label>
          <select
            id="ng-date-range"
            name="defaultDateRange"
            value={defaultDateRange}
            onChange={(event) => {
              setDefaultDateRange(event.target.value as NewsletterDateRange);
            }}
            className={FIELD_CLASS}
          >
            {DATE_RANGE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="ng-article-count" className={LABEL_CLASS}>
            Default articles
          </label>
          <input
            id="ng-article-count"
            name="defaultArticles"
            type="number"
            min={1}
            max={20}
            value={defaultArticles}
            onChange={(event) => {
              const next = Number.parseInt(event.target.value, 10);
              setDefaultArticles(Number.isNaN(next) ? DEFAULT_ARTICLE_COUNT : next);
            }}
            className={FIELD_CLASS}
          />
        </div>

        <div>
          <label htmlFor="ng-kb" className={LABEL_CLASS}>
            Knowledge base (optional)
          </label>
          <select
            id="ng-kb"
            name="kbId"
            value={kbId}
            onChange={(event) => {
              setKbId(event.target.value);
            }}
            className={FIELD_CLASS}
          >
            <option value="">None</option>
            {knowledgeBases.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="ng-brand-context" className={LABEL_CLASS}>
          Brand context (optional)
        </label>
        <textarea
          id="ng-brand-context"
          name="brandContext"
          rows={3}
          value={brandContext}
          onChange={(event) => {
            setBrandContext(event.target.value);
          }}
          placeholder="Anything the writer should know about your brand voice."
          className={FIELD_CLASS}
        />
      </div>

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Saving…" : "Save Project"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
