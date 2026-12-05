/**
 * @file Business-info form — presentational; collects the lead-magnet brief.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: edits the business info through `onChange` and signals
 * `onNext` when the required fields are present. It never fetches — the page
 * owns the concept-generation lifecycle.
 */
import type { ReactElement } from "react";
import type { BusinessInfo } from "./api";
import { LANGUAGE_OPTIONS } from "./constants";
import type { IndustryTemplate } from "./industryTemplates";

/** A partial update to the business info. */
export type BusinessInfoPatch = Partial<BusinessInfo>;

/** Props for {@link BusinessInfoForm}. */
export interface BusinessInfoFormProps {
  /** The current business info. */
  businessInfo: BusinessInfo;
  /** The template that seeded this form, or null. */
  template: IndustryTemplate | null;
  /** True while the next step (concept generation) is in flight. */
  isGenerating: boolean;
  /** Applies a partial update. */
  onChange: (patch: BusinessInfoPatch) => void;
  /** Advances to concept generation. */
  onNext: () => void;
  /** Returns to the template gallery. */
  onBack: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

const PREFERRED_TYPES: readonly { value: string; label: string }[] = [
  { value: "", label: "Let AI recommend" },
  { value: "checklist", label: "Checklist" },
  { value: "cheat-sheet", label: "Cheat sheet" },
  { value: "guide", label: "Guide" },
  { value: "template", label: "Template / worksheet" },
  { value: "toolkit", label: "Toolkit" },
];

/** Controlled business-info form; required fields gate the continue button. */
export function BusinessInfoForm({
  businessInfo,
  template,
  isGenerating,
  onChange,
  onNext,
  onBack,
}: BusinessInfoFormProps): ReactElement {
  const majorLanguages = LANGUAGE_OPTIONS.filter((option) => option.group === "major");
  const emergingLanguages = LANGUAGE_OPTIONS.filter((option) => option.group === "emerging");
  const canContinue =
    businessInfo.industry.trim() !== "" &&
    businessInfo.idealCustomer.trim() !== "" &&
    businessInfo.mainProblem.trim() !== "";

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (canContinue && !isGenerating) {
          onNext();
        }
      }}
      aria-label="Business information"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      {template !== null && (
        <div className="flex items-center gap-2 rounded-md bg-primary/5 px-3 py-2 text-sm">
          <span aria-hidden="true">{template.icon}</span>
          <span className="font-medium">Using the {template.name} template</span>
        </div>
      )}

      <div>
        <label htmlFor="lm-industry" className={LABEL_CLASS}>
          Industry / niche <span className="text-destructive">*</span>
        </label>
        <input
          id="lm-industry"
          value={businessInfo.industry}
          onChange={(event) => {
            onChange({ industry: event.target.value });
          }}
          placeholder="e.g. B2B SaaS, dental practice, fitness coaching"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="lm-customer" className={LABEL_CLASS}>
          Ideal customer <span className="text-destructive">*</span>
        </label>
        <textarea
          id="lm-customer"
          rows={2}
          value={businessInfo.idealCustomer}
          onChange={(event) => {
            onChange({ idealCustomer: event.target.value });
          }}
          placeholder="Who are you trying to reach?"
          className={`${FIELD_CLASS} resize-none`}
        />
      </div>

      <div>
        <label htmlFor="lm-problem" className={LABEL_CLASS}>
          Main problem you solve <span className="text-destructive">*</span>
        </label>
        <textarea
          id="lm-problem"
          rows={2}
          value={businessInfo.mainProblem}
          onChange={(event) => {
            onChange({ mainProblem: event.target.value });
          }}
          placeholder="What pain point does your offer address?"
          className={`${FIELD_CLASS} resize-none`}
        />
      </div>

      <div>
        <label htmlFor="lm-journey" className={LABEL_CLASS}>
          Customer journey (optional)
        </label>
        <textarea
          id="lm-journey"
          rows={2}
          value={businessInfo.customerJourney}
          onChange={(event) => {
            onChange({ customerJourney: event.target.value });
          }}
          placeholder="How do customers typically discover and buy from you?"
          className={`${FIELD_CLASS} resize-none`}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="lm-type" className={LABEL_CLASS}>
            Preferred format
          </label>
          <select
            id="lm-type"
            value={businessInfo.preferredType}
            onChange={(event) => {
              onChange({ preferredType: event.target.value });
            }}
            className={FIELD_CLASS}
          >
            {PREFERRED_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="lm-language" className={LABEL_CLASS}>
            Target language &amp; market
          </label>
          <select
            id="lm-language"
            value={businessInfo.targetLanguage}
            onChange={(event) => {
              onChange({ targetLanguage: event.target.value });
            }}
            className={FIELD_CLASS}
          >
            <optgroup label="Major markets">
              {majorLanguages.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
            <optgroup label="Emerging markets">
              {emergingLanguages.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      <div className="flex justify-between gap-3 border-t pt-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={!canContinue || isGenerating}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isGenerating ? "Generating ideas…" : "Generate concept ideas"}
        </button>
      </div>
    </form>
  );
}
