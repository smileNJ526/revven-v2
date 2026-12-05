/**
 * @file Perfect Hire brief form — presentational; owns only local input state.
 * @layer feature:perfect-hire (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the free-text intake plus the guided answers and
 * hands a complete {@link PerfectHireInput} to the page via `onSubmit`. It never
 * fetches or mutates — the page owns the request lifecycle and passes
 * `isPending` back down to disable submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { PerfectHireInput } from "./api";
import { HIRE_QUESTIONS, INTAKE_EXAMPLES, MIN_DESCRIPTION_LENGTH } from "./constants";

/** Props for {@link PerfectHireForm}. */
export interface PerfectHireFormProps {
  /** True while a generation request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onSubmit: (input: PerfectHireInput) => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

type Answers = Record<string, string>;

/** Controlled brief form; a valid description gates the submit button. */
export function PerfectHireForm({ isPending, onSubmit }: PerfectHireFormProps): ReactElement {
  const [description, setDescription] = useState("");
  const [answers, setAnswers] = useState<Answers>({});

  const canSubmit =
    description.trim().length >= MIN_DESCRIPTION_LENGTH &&
    HIRE_QUESTIONS.every((q) => (answers[q.id] ?? "").trim().length > 0) &&
    !isPending;

  function setAnswer(id: string, value: string): void {
    setAnswers((current) => ({ ...current, [id]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onSubmit({
      initialDescription: description,
      hours: answers.hours ?? "",
      experience: answers.experience ?? "",
      budget: answers.budget ?? "",
      goal: answers.goal ?? "",
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Hire brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="ph-description" className={LABEL_CLASS}>
          What do you need help with? <span className="text-destructive">*</span>
        </label>
        <textarea
          id="ph-description"
          name="description"
          rows={4}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
          placeholder="Describe the work you need done, in your own words…"
          className={FIELD_CLASS}
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Minimum {MIN_DESCRIPTION_LENGTH.toString()} characters.
        </p>
        <div className="mt-3 flex flex-wrap gap-2" aria-label="Example descriptions">
          {INTAKE_EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => {
                setDescription(example);
              }}
              className="rounded-full border border-input bg-background px-3 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {example}
            </button>
          ))}
        </div>
      </div>

      {HIRE_QUESTIONS.map((question) => {
        const fieldId = `ph-${question.id}`;
        return (
          <div key={question.id}>
            <label htmlFor={fieldId} className={LABEL_CLASS}>
              {question.question} <span className="text-destructive">*</span>
            </label>
            {question.options ? (
              <select
                id={fieldId}
                name={question.id}
                value={answers[question.id] ?? ""}
                onChange={(event) => {
                  setAnswer(question.id, event.target.value);
                }}
                className={FIELD_CLASS}
              >
                <option value="">Select an option…</option>
                {question.options.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <textarea
                id={fieldId}
                name={question.id}
                rows={3}
                value={answers[question.id] ?? ""}
                onChange={(event) => {
                  setAnswer(question.id, event.target.value);
                }}
                placeholder={question.placeholder}
                className={FIELD_CLASS}
              />
            )}
          </div>
        );
      })}

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Building your package…" : "Generate My Perfect Hire"}
      </button>
    </form>
  );
}
