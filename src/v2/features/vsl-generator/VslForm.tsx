/**
 * @file VSL Generator brief form — presentational; owns only local input state.
 * @layer feature:vsl-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link VslProjectDraft}
 * to the page via `onSubmit`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit. When an
 * `initialDraft` is supplied the form pre-fills for editing.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { VslMode, VslProjectDraft } from "./api";
import { VSL_GUARANTEES, VSL_LENGTHS, VSL_TONES, emptyDraft } from "./constants";

/** Props for {@link VslForm}. */
export interface VslFormProps {
  /** True while a save request is in flight (disables submit). */
  isPending: boolean;
  /** Pre-fill values for editing; a fresh empty draft when omitted. */
  initialDraft?: VslProjectDraft;
  /** Called with the assembled draft when the form is submitted. */
  onSubmit: (draft: VslProjectDraft) => void;
  /** Optional cancel handler (rendered as a secondary button when provided). */
  onCancel?: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

const MIN_NAME_LENGTH = 2;

/** Controlled brief form; a project name and product name gate the submit button. */
export function VslForm({
  isPending,
  initialDraft,
  onSubmit,
  onCancel,
}: VslFormProps): ReactElement {
  const [draft, setDraft] = useState<VslProjectDraft>(initialDraft ?? emptyDraft());

  const canSubmit =
    draft.projectName.trim().length >= MIN_NAME_LENGTH &&
    draft.productName.trim().length >= MIN_NAME_LENGTH &&
    !isPending;

  function update<K extends keyof VslProjectDraft>(key: K, value: VslProjectDraft[K]): void {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onSubmit(draft);
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="VSL brief"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="vsl-project-name" className={LABEL_CLASS}>
          Project name <span className="text-destructive">*</span>
        </label>
        <input
          id="vsl-project-name"
          name="projectName"
          value={draft.projectName}
          onChange={(event) => {
            update("projectName", event.target.value);
          }}
          placeholder="My VSL project"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-mode" className={LABEL_CLASS}>
          Mode
        </label>
        <select
          id="vsl-mode"
          name="mode"
          value={draft.mode}
          onChange={(event) => {
            update("mode", event.target.value as VslMode);
          }}
          className={FIELD_CLASS}
        >
          <option value="simple">Simple</option>
          <option value="advanced">Advanced</option>
        </select>
      </div>

      <div>
        <label htmlFor="vsl-product-name" className={LABEL_CLASS}>
          Product name <span className="text-destructive">*</span>
        </label>
        <input
          id="vsl-product-name"
          name="productName"
          value={draft.productName}
          onChange={(event) => {
            update("productName", event.target.value);
          }}
          placeholder="Product or service name"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-what-it-does" className={LABEL_CLASS}>
          What it does
        </label>
        <textarea
          id="vsl-what-it-does"
          name="whatItDoes"
          rows={2}
          value={draft.whatItDoes}
          onChange={(event) => {
            update("whatItDoes", event.target.value);
          }}
          placeholder="One-line description of the product"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-audience" className={LABEL_CLASS}>
          Target audience
        </label>
        <input
          id="vsl-audience"
          name="targetAudience"
          value={draft.targetAudience}
          onChange={(event) => {
            update("targetAudience", event.target.value);
          }}
          placeholder="Who is this for?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-benefit" className={LABEL_CLASS}>
          Main benefit
        </label>
        <input
          id="vsl-benefit"
          name="mainBenefit"
          value={draft.mainBenefit}
          onChange={(event) => {
            update("mainBenefit", event.target.value);
          }}
          placeholder="The single biggest benefit"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-mechanism" className={LABEL_CLASS}>
          Unique mechanism
        </label>
        <input
          id="vsl-mechanism"
          name="uniqueMechanism"
          value={draft.uniqueMechanism}
          onChange={(event) => {
            update("uniqueMechanism", event.target.value);
          }}
          placeholder="What makes it different?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="vsl-problem" className={LABEL_CLASS}>
          Main problem
        </label>
        <textarea
          id="vsl-problem"
          name="mainProblem"
          rows={2}
          value={draft.mainProblem}
          onChange={(event) => {
            update("mainProblem", event.target.value);
          }}
          placeholder="The core problem the audience faces"
          className={FIELD_CLASS}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor="vsl-length" className={LABEL_CLASS}>
            Target length
          </label>
          <select
            id="vsl-length"
            name="vslLength"
            value={draft.vslLength}
            onChange={(event) => {
              update("vslLength", event.target.value);
            }}
            className={FIELD_CLASS}
          >
            {VSL_LENGTHS.map((length) => (
              <option key={length} value={length}>
                {length}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="vsl-tone" className={LABEL_CLASS}>
            Tone
          </label>
          <select
            id="vsl-tone"
            name="tone"
            value={draft.tone}
            onChange={(event) => {
              update("tone", event.target.value);
            }}
            className={FIELD_CLASS}
          >
            {VSL_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {tone}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="vsl-guarantee" className={LABEL_CLASS}>
            Guarantee
          </label>
          <select
            id="vsl-guarantee"
            name="guarantee"
            value={draft.guarantee}
            onChange={(event) => {
              update("guarantee", event.target.value);
            }}
            className={FIELD_CLASS}
          >
            {VSL_GUARANTEES.map((guarantee) => (
              <option key={guarantee} value={guarantee}>
                {guarantee}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="vsl-energy" className={LABEL_CLASS}>
          Energy level: {draft.energyLevel.toString()}
        </label>
        <input
          id="vsl-energy"
          name="energyLevel"
          type="range"
          min={1}
          max={10}
          value={draft.energyLevel}
          onChange={(event) => {
            update("energyLevel", Number(event.target.value));
          }}
          className="mt-2 block w-full cursor-pointer accent-primary"
        />
      </div>

      {draft.mode === "advanced" && (
        <fieldset className="flex flex-col gap-4 rounded-lg border p-4">
          <legend className={LABEL_CLASS}>Advanced context</legend>
          <div>
            <label htmlFor="vsl-tried" className={LABEL_CLASS}>
              What they tried
            </label>
            <textarea
              id="vsl-tried"
              name="whatTheyTried"
              rows={2}
              value={draft.whatTheyTried}
              onChange={(event) => {
                update("whatTheyTried", event.target.value);
              }}
              placeholder="Solutions the audience already tried"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="vsl-dream" className={LABEL_CLASS}>
              Dream outcome
            </label>
            <textarea
              id="vsl-dream"
              name="dreamOutcome"
              rows={2}
              value={draft.dreamOutcome}
              onChange={(event) => {
                update("dreamOutcome", event.target.value);
              }}
              placeholder="The ideal result the audience wants"
              className={FIELD_CLASS}
            />
          </div>
        </fieldset>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isPending ? "Saving project…" : "Save Project"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
