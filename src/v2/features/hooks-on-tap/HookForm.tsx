/**
 * @file Hooks On Tap brief form — presentational; owns only local input state.
 * @layer feature:hooks-on-tap (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief and hands a complete {@link HookInput}
 * to the page via `onGenerate`. It never fetches or mutates — the page owns the
 * request lifecycle and passes `isPending` back down to disable submit.
 */
import { useState, type SubmitEvent, type ReactElement } from "react";
import type { HookInput, HookUrgency } from "./api";

/** Props for {@link HookForm}. */
export interface HookFormProps {
  /** True while a generation request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the form is submitted. */
  onGenerate: (input: HookInput) => void;
}

const URGENCY_OPTIONS: readonly { value: HookUrgency; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled brief form; the required fields gate the submit button. */
export function HookForm({ isPending, onGenerate }: HookFormProps): ReactElement {
  const [product, setProduct] = useState("");
  const [audience, setAudience] = useState("");
  const [benefits, setBenefits] = useState("");
  const [painPoints, setPainPoints] = useState("");
  const [uniqueMechanism, setUniqueMechanism] = useState("");
  const [urgency, setUrgency] = useState<HookUrgency>("medium");

  const canSubmit = product.trim() !== "" && audience.trim() !== "" && !isPending;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }
    onGenerate({ product, audience, benefits, painPoints, uniqueMechanism, urgency });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Hook brief"
      className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div>
        <label htmlFor="hot-product" className={LABEL_CLASS}>
          Product or service <span className="text-destructive">*</span>
        </label>
        <input
          id="hot-product"
          name="product"
          required
          value={product}
          onChange={(event) => {
            setProduct(event.target.value);
          }}
          placeholder="e.g. AI email assistant"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="hot-audience" className={LABEL_CLASS}>
          Target audience <span className="text-destructive">*</span>
        </label>
        <input
          id="hot-audience"
          name="audience"
          required
          value={audience}
          onChange={(event) => {
            setAudience(event.target.value);
          }}
          placeholder="e.g. busy founders"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="hot-benefits" className={LABEL_CLASS}>
          Key benefits
        </label>
        <textarea
          id="hot-benefits"
          name="benefits"
          rows={2}
          value={benefits}
          onChange={(event) => {
            setBenefits(event.target.value);
          }}
          placeholder="What do they gain?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="hot-pain" className={LABEL_CLASS}>
          Pain points
        </label>
        <textarea
          id="hot-pain"
          name="painPoints"
          rows={2}
          value={painPoints}
          onChange={(event) => {
            setPainPoints(event.target.value);
          }}
          placeholder="What frustrates them today?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="hot-mechanism" className={LABEL_CLASS}>
          Unique mechanism
        </label>
        <input
          id="hot-mechanism"
          name="uniqueMechanism"
          value={uniqueMechanism}
          onChange={(event) => {
            setUniqueMechanism(event.target.value);
          }}
          placeholder="What makes it different?"
          className={FIELD_CLASS}
        />
      </div>

      <div>
        <label htmlFor="hot-urgency" className={LABEL_CLASS}>
          Urgency
        </label>
        <select
          id="hot-urgency"
          name="urgency"
          value={urgency}
          onChange={(event) => {
            setUrgency(event.target.value as HookUrgency);
          }}
          className={FIELD_CLASS}
        >
          {URGENCY_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? "Generating…" : "Generate hooks"}
      </button>
    </form>
  );
}
