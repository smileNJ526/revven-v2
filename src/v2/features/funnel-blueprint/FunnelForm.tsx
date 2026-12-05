/**
 * @file Funnel Blueprint setup wizard — presentational; owns only local state.
 * @layer feature:funnel-blueprint (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it collects the brief across two steps (business context +
 * competitor selection) and hands a complete {@link CreateProjectInput} to the
 * page via `onSubmit`. It never fetches — the page loads competitors and passes
 * them down, and passes `isPending` back to disable the submit button.
 */
import { useState, type ReactElement } from "react";
import type { Competitor, CreateProjectInput } from "./api";
import { DEFAULT_FUNNEL_STAGE, FUNNEL_STAGES } from "./constants";

/** Props for {@link FunnelForm}. */
export interface FunnelFormProps {
  /** Competitors available to analyze. */
  competitors: readonly Competitor[];
  /** True while competitors are loading. */
  isLoadingCompetitors: boolean;
  /** True while a create/generate request is in flight (disables submit). */
  isPending: boolean;
  /** Called with the assembled brief when the wizard completes. */
  onSubmit: (input: CreateProjectInput) => void;
  /** Called when the user cancels the wizard. */
  onCancel: () => void;
}

const FIELD_CLASS =
  "mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const LABEL_CLASS = "block text-sm font-medium text-foreground";

/** Controlled two-step wizard; validation gates each step. */
export function FunnelForm({
  competitors,
  isLoadingCompetitors,
  isPending,
  onSubmit,
  onCancel,
}: FunnelFormProps): ReactElement {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [industry, setIndustry] = useState("");
  const [targetMarket, setTargetMarket] = useState("");
  const [currentFunnelStage, setCurrentFunnelStage] = useState(DEFAULT_FUNNEL_STAGE);
  const [competitorIds, setCompetitorIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const step1Valid =
    name.trim() !== "" &&
    businessName.trim() !== "" &&
    industry.trim() !== "" &&
    targetMarket.trim() !== "";

  function toggleCompetitor(id: string): void {
    setCompetitorIds((current) =>
      current.includes(id) ? current.filter((c) => c !== id) : [...current, id],
    );
  }

  function handleNext(): void {
    if (!step1Valid) {
      setError("Fill in all business details to continue.");
      return;
    }
    setError(null);
    setStep(2);
  }

  function handleSubmit(): void {
    if (competitorIds.length === 0) {
      setError("Select at least one competitor.");
      return;
    }
    setError(null);
    onSubmit({
      name: name.trim(),
      businessName: businessName.trim(),
      industry: industry.trim(),
      targetMarket: targetMarket.trim(),
      currentFunnelStage,
      competitorIds,
    });
  }

  return (
    <section
      aria-label="Funnel blueprint setup"
      className="flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold">
          {step === 1 ? "Business details" : "Select competitors"}
        </h2>
        <span className="text-xs text-muted-foreground">Step {step.toString()} of 2</span>
      </div>

      {error !== null && <p className="text-sm font-medium text-destructive">{error}</p>}

      {step === 1 ? (
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor="fb-name" className={LABEL_CLASS}>
              Project name <span className="text-destructive">*</span>
            </label>
            <input
              id="fb-name"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              placeholder="e.g. Q3 Launch Funnel"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="fb-business" className={LABEL_CLASS}>
              Business name <span className="text-destructive">*</span>
            </label>
            <input
              id="fb-business"
              name="businessName"
              value={businessName}
              onChange={(event) => {
                setBusinessName(event.target.value);
              }}
              placeholder="e.g. Acme Co."
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="fb-industry" className={LABEL_CLASS}>
              Industry <span className="text-destructive">*</span>
            </label>
            <input
              id="fb-industry"
              name="industry"
              value={industry}
              onChange={(event) => {
                setIndustry(event.target.value);
              }}
              placeholder="e.g. SaaS"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="fb-market" className={LABEL_CLASS}>
              Target market <span className="text-destructive">*</span>
            </label>
            <textarea
              id="fb-market"
              name="targetMarket"
              rows={3}
              value={targetMarket}
              onChange={(event) => {
                setTargetMarket(event.target.value);
              }}
              placeholder="Who are you selling to?"
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="fb-stage" className={LABEL_CLASS}>
              Current funnel stage
            </label>
            <select
              id="fb-stage"
              name="currentFunnelStage"
              value={currentFunnelStage}
              onChange={(event) => {
                setCurrentFunnelStage(event.target.value);
              }}
              className={FIELD_CLASS}
            >
              {FUNNEL_STAGES.map((stage) => (
                <option key={stage.value} value={stage.value}>
                  {stage.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Next
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Choose the competitors whose intel should shape this blueprint.
          </p>
          {isLoadingCompetitors ? (
            <p className="text-sm text-muted-foreground" data-testid="competitors-loading">
              Loading competitors…
            </p>
          ) : competitors.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No competitors with analyzed data are available yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-2" aria-label="Competitors">
              {competitors.map((competitor) => {
                const selected = competitorIds.includes(competitor.id);
                return (
                  <li key={competitor.id}>
                    <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border p-3 transition-colors hover:bg-muted">
                      <span className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium text-foreground">
                          {competitor.name}
                        </span>
                        {competitor.industry !== null && competitor.industry !== "" && (
                          <span className="text-xs text-muted-foreground">
                            {competitor.industry}
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        aria-label={`Select ${competitor.name}`}
                        checked={selected}
                        onChange={() => {
                          toggleCompetitor(competitor.id);
                        }}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setStep(1);
              }}
              className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPending ? "Generating blueprint…" : "Generate Blueprint"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
