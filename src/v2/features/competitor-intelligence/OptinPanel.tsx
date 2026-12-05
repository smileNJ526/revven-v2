/**
 * @file The competitor profile "Opt-in Page" tab: shows the scraped opt-in page
 *   analysis and lets the user (re)trigger the analysis edge function.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it takes the query result + a trigger callback as props. The
 * analysis columns are `Json | null`, so every field is narrowed defensively
 * (typeof / Array.isArray) before rendering — no `any`.
 */
import {
  ArrowTopRightOnSquareIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import type { OptinPageAnalysis } from "@/v2/features/competitor-intelligence/api";
import {
  asStringArray,
  labeledItems,
  optionalString,
} from "@/v2/features/competitor-intelligence/json";

/** Props for {@link OptinPanel}. */
export interface OptinPanelProps {
  /** The competitor's website URL, if configured. */
  readonly website: string | null;
  /** The loaded opt-in analysis, or null when not yet analyzed. */
  readonly analysis: OptinPageAnalysis | null | undefined;
  /** Whether the analysis query is loading. */
  readonly isLoading: boolean;
  /** Whether the analysis query failed. */
  readonly isError: boolean;
  /** The query error, if any. */
  readonly error: unknown;
  /** Whether an analyze request is in flight. */
  readonly isAnalyzing: boolean;
  /** Triggers the opt-in analysis. */
  readonly onAnalyze: () => void;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the opt-in page analysis panel with its loading/empty/data states. */
export function OptinPanel({
  website,
  analysis,
  isLoading,
  isError,
  error,
  isAnalyzing,
  onAnalyze,
}: OptinPanelProps): ReactElement {
  if (isLoading) {
    return (
      <div
        className="rounded-lg border bg-card p-6 text-card-foreground"
        data-testid="optin-loading"
      >
        <p className="text-sm text-muted-foreground">Loading opt-in analysis…</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border bg-card p-6 text-card-foreground">
        <p className="text-sm font-medium text-destructive">{errorMessage(error)}</p>
      </div>
    );
  }

  if (website === null || website === "") {
    return (
      <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <ArrowTopRightOnSquareIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <h3 className="text-base font-semibold">No website configured</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Add a website URL to this competitor to analyze their opt-in page.
        </p>
      </div>
    );
  }

  if (analysis === null || analysis === undefined) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <SparklesIcon aria-hidden="true" className="h-10 w-10 text-muted-foreground" />
        <h3 className="text-base font-semibold">Opt-in page not analyzed yet</h3>
        <p className="max-w-sm text-sm text-muted-foreground">
          Analyze their opt-in page to see how they capture email signups.
        </p>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="mt-2 inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SparklesIcon aria-hidden="true" className="h-4 w-4" />
          {isAnalyzing ? "Analyzing…" : "Analyze opt-in page"}
        </button>
      </div>
    );
  }

  const headline = optionalString(analysis.headline);
  const subheadline = optionalString(analysis.subheadline);
  const valueProp = optionalString(analysis.value_proposition);
  const ctaButtons = asStringArray(analysis.cta_buttons);
  const formFields = labeledItems(analysis.form_fields);
  const socialProof = labeledItems(analysis.social_proof);
  const trustElements = labeledItems(analysis.trust_elements);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold tracking-tight">Opt-in page analysis</h2>
        <button
          type="button"
          onClick={onAnalyze}
          disabled={isAnalyzing}
          className="inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowPathIcon aria-hidden="true" className={`h-4 w-4 ${isAnalyzing ? "animate-spin" : ""}`} />
          {isAnalyzing ? "Re-analyzing…" : "Re-analyze"}
        </button>
      </div>

      {(headline !== null || valueProp !== null) && (
        <section className="rounded-lg border bg-card p-6 text-card-foreground">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">
            Headline &amp; value proposition
          </h3>
          {headline !== null && <p className="text-xl font-bold">{headline}</p>}
          {subheadline !== null && (
            <p className="mt-1 text-base text-muted-foreground">{subheadline}</p>
          )}
          {valueProp !== null && (
            <div className="mt-4 rounded-lg bg-muted p-4">
              <p className="mb-1 text-xs font-medium text-muted-foreground">
                Core value proposition
              </p>
              <p className="text-sm">{valueProp}</p>
            </div>
          )}
        </section>
      )}

      {formFields.length > 0 && (
        <section className="rounded-lg border bg-card p-6 text-card-foreground">
          <h3 className="mb-4 text-base font-semibold">Opt-in form fields</h3>
          <ul className="flex flex-col gap-2">
            {formFields.map((field, idx) => (
              <li
                key={`${field.label}-${idx.toString()}`}
                className="flex items-center justify-between rounded-lg bg-muted p-3"
              >
                <span className="text-sm font-medium">{field.label}</span>
                {field.type !== null && (
                  <span className="text-xs text-muted-foreground">{field.type}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {ctaButtons.length > 0 && (
        <section className="rounded-lg border bg-card p-6 text-card-foreground">
          <h3 className="mb-4 text-base font-semibold">Call-to-action buttons</h3>
          <div className="flex flex-wrap gap-2">
            {ctaButtons.map((cta, idx) => (
              <span
                key={`${cta}-${idx.toString()}`}
                className="rounded-md bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary"
              >
                {cta}
              </span>
            ))}
          </div>
        </section>
      )}

      {trustElements.length > 0 && (
        <section className="rounded-lg border bg-card p-6 text-card-foreground">
          <h3 className="mb-4 text-base font-semibold">Trust &amp; credibility</h3>
          <ul className="flex flex-col gap-3">
            {trustElements.map((element, idx) => (
              <li key={`${element.label}-${idx.toString()}`} className="flex items-start gap-3 rounded-lg bg-muted p-3">
                <CheckCircleIcon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <p className="text-sm">{element.label}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {socialProof.length > 0 && (
        <section className="rounded-lg border bg-card p-6 text-card-foreground">
          <h3 className="mb-4 text-base font-semibold">Social proof</h3>
          <ul className="flex flex-col gap-3">
            {socialProof.map((proof, idx) => (
              <li key={`${proof.label}-${idx.toString()}`} className="rounded-lg bg-muted p-3 text-sm">
                {proof.label}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
