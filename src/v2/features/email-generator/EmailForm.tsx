/**
 * @file Email Generator project form — presentational; owns only local input state.
 * @layer feature:email-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the campaign brief and hands a complete
 * {@link EmailProjectInput} to the page via `onSubmit`. It never fetches or
 * mutates — the page owns the request lifecycle and passes `isPending` back down
 * to disable submit. Required fields gate the submit button.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { BrandVoiceOption, EmailProjectInput } from "./api";
import {
  DEFAULT_PROJECT_INPUT,
  EMAIL_LENGTHS,
  EMAIL_TYPES,
  FRAMEWORKS,
  PRIMARY_GOALS,
  PSYCHOLOGICAL_TRIGGERS,
  SUBJECT_LINE_STYLES,
  TONES,
} from "./constants";

/** Props for {@link EmailForm}. */
export interface EmailFormProps {
  /** True while a create/update request is in flight (disables submit). */
  isPending: boolean;
  /** Existing project to edit, or null to start a fresh brief. */
  initialValue: EmailProjectInput | null;
  /** Brand voices available to link (may be empty). */
  brandVoices: readonly BrandVoiceOption[];
  /** Called with the assembled brief when the form is submitted. */
  onSubmit: (input: EmailProjectInput) => void;
  /** Called when the user cancels the form. */
  onCancel: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled project form; required fields gate the submit button. */
export function EmailForm({
  isPending,
  initialValue,
  brandVoices,
  onSubmit,
  onCancel,
}: EmailFormProps): ReactElement {
  const [form, setForm] = useState<EmailProjectInput>(initialValue ?? DEFAULT_PROJECT_INPUT);

  function update<K extends keyof EmailProjectInput>(key: K, value: EmailProjectInput[K]): void {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function toggleTrigger(trigger: string): void {
    setForm((current) => {
      const has = current.triggers.includes(trigger);
      return {
        ...current,
        triggers: has
          ? current.triggers.filter((t) => t !== trigger)
          : [...current.triggers, trigger],
      };
    });
  }

  const canSubmit =
    form.projectName.trim() !== "" &&
    form.businessName.trim() !== "" &&
    form.productService.trim() !== "" &&
    form.targetAudience.trim() !== "" &&
    form.mainBenefit.trim() !== "" &&
    form.painPoints.trim() !== "" &&
    form.uniqueValue.trim() !== "" &&
    form.callToAction.trim() !== "" &&
    !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onSubmit(form);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Email project"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="eg-project-name" className={LABEL_CLASS}>
          Project name <span className="text-destructive">*</span>
        </label>
        <input
          id="eg-project-name"
          type="text"
          value={form.projectName}
          onChange={(event) => {
            update("projectName", event.target.value);
          }}
          placeholder="e.g. Q3 Product Launch"
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="eg-email-type" className={LABEL_CLASS}>
            Email type
          </label>
          <select
            id="eg-email-type"
            value={form.emailType}
            onChange={(event) => {
              update("emailType", event.target.value as EmailProjectInput["emailType"]);
            }}
            className={FIELD_CLASS}
          >
            {EMAIL_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eg-business-name" className={LABEL_CLASS}>
            Business name <span className="text-destructive">*</span>
          </label>
          <input
            id="eg-business-name"
            type="text"
            value={form.businessName}
            onChange={(event) => {
              update("businessName", event.target.value);
            }}
            className={FIELD_CLASS}
          />
        </div>
      </div>

      <div>
        <label htmlFor="eg-product-service" className={LABEL_CLASS}>
          Product / service <span className="text-destructive">*</span>
        </label>
        <input
          id="eg-product-service"
          type="text"
          value={form.productService}
          onChange={(event) => {
            update("productService", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="eg-target-audience" className={LABEL_CLASS}>
          Target audience <span className="text-destructive">*</span>
        </label>
        <textarea
          id="eg-target-audience"
          rows={2}
          value={form.targetAudience}
          onChange={(event) => {
            update("targetAudience", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="eg-main-benefit" className={LABEL_CLASS}>
          Main benefit <span className="text-destructive">*</span>
        </label>
        <textarea
          id="eg-main-benefit"
          rows={2}
          value={form.mainBenefit}
          onChange={(event) => {
            update("mainBenefit", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="eg-pain-points" className={LABEL_CLASS}>
          Pain points <span className="text-destructive">*</span>
        </label>
        <textarea
          id="eg-pain-points"
          rows={2}
          value={form.painPoints}
          onChange={(event) => {
            update("painPoints", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="eg-unique-value" className={LABEL_CLASS}>
          Unique value <span className="text-destructive">*</span>
        </label>
        <textarea
          id="eg-unique-value"
          rows={2}
          value={form.uniqueValue}
          onChange={(event) => {
            update("uniqueValue", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="eg-call-to-action" className={LABEL_CLASS}>
          Call to action <span className="text-destructive">*</span>
        </label>
        <input
          id="eg-call-to-action"
          type="text"
          value={form.callToAction}
          onChange={(event) => {
            update("callToAction", event.target.value);
          }}
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="eg-framework" className={LABEL_CLASS}>
            Framework
          </label>
          <select
            id="eg-framework"
            value={form.framework}
            onChange={(event) => {
              update("framework", event.target.value as EmailProjectInput["framework"]);
            }}
            className={FIELD_CLASS}
          >
            {FRAMEWORKS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eg-primary-goal" className={LABEL_CLASS}>
            Primary goal
          </label>
          <select
            id="eg-primary-goal"
            value={form.primaryGoal}
            onChange={(event) => {
              update("primaryGoal", event.target.value as EmailProjectInput["primaryGoal"]);
            }}
            className={FIELD_CLASS}
          >
            {PRIMARY_GOALS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eg-tone" className={LABEL_CLASS}>
            Tone
          </label>
          <select
            id="eg-tone"
            value={form.tone}
            onChange={(event) => {
              update("tone", event.target.value as EmailProjectInput["tone"]);
            }}
            className={FIELD_CLASS}
          >
            {TONES.map((tone) => (
              <option key={tone} value={tone}>
                {tone}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="eg-subject-style" className={LABEL_CLASS}>
            Subject line style
          </label>
          <select
            id="eg-subject-style"
            value={form.subjectLineStyle}
            onChange={(event) => {
              update(
                "subjectLineStyle",
                event.target.value as EmailProjectInput["subjectLineStyle"],
              );
            }}
            className={FIELD_CLASS}
          >
            {SUBJECT_LINE_STYLES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="eg-email-length" className={LABEL_CLASS}>
            Email length
          </label>
          <select
            id="eg-email-length"
            value={form.emailLength}
            onChange={(event) => {
              update("emailLength", event.target.value as EmailProjectInput["emailLength"]);
            }}
            className={FIELD_CLASS}
          >
            {EMAIL_LENGTHS.map((length) => (
              <option key={length} value={length}>
                {length}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className={LABEL_CLASS}>Psychological triggers (optional)</legend>
        <div className="flex flex-wrap gap-2">
          {PSYCHOLOGICAL_TRIGGERS.map((trigger) => {
            const active = form.triggers.includes(trigger.value);
            return (
              <button
                key={trigger.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  toggleTrigger(trigger.value);
                }}
                className={
                  active
                    ? "rounded-full bg-primary px-3 py-1 text-xs font-medium text-primary-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    : "rounded-full border border-input bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                }
              >
                {trigger.label}
              </button>
            );
          })}
        </div>
      </fieldset>

      {brandVoices.length > 0 && (
        <div>
          <label htmlFor="eg-brand-voice" className={LABEL_CLASS}>
            Brand voice (optional)
          </label>
          <select
            id="eg-brand-voice"
            value={form.brandVoiceId ?? ""}
            onChange={(event) => {
              update("brandVoiceId", event.target.value === "" ? undefined : event.target.value);
            }}
            className={FIELD_CLASS}
          >
            <option value="">No brand voice</option>
            {brandVoices.map((voice) => (
              <option key={voice.id} value={voice.id}>
                {voice.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="flex gap-2">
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
