/**
 * @file Competitor Intelligence: the AI analysis panel for one competitor email.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders scores, feedback, copy mechanics, offer, and the Json
 * arrays (recommendations, emotional triggers, key insights, proof elements).
 * Every Json field is narrowed defensively (Array.isArray / typeof) — the shape
 * is untrusted, so nothing is asserted with `any` or `!`.
 */
import {
  BoltIcon,
  LightBulbIcon,
  SparklesIcon,
  TagIcon,
  Cog6ToothIcon,
} from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { EmailAnalysis } from "./api";
import { ScoreBadge } from "./ScoreBadge";

/** Props for {@link EmailAnalysisPanel}. */
export interface EmailAnalysisPanelProps {
  /** The AI analysis to render. */
  readonly analysis: EmailAnalysis;
}

/** One normalized recommendation row. */
interface Recommendation {
  readonly issue: string;
  readonly suggestion: string;
  readonly priority: string;
}

/** Coerces an unknown Json value into a list of plain strings. */
function toStringList(value: unknown): readonly string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.filter((item): item is string => typeof item === "string" && item !== "");
}

/** Reads a string field from an unknown record, or null when absent. */
function readString(record: Record<string, unknown>, key: string): string | null {
  const value = record[key];
  return typeof value === "string" && value !== "" ? value : null;
}

/** Normalizes an unknown Json entry into a {@link Recommendation}. */
function toRecommendation(entry: unknown): Recommendation | null {
  if (typeof entry !== "object" || entry === null) {
    return null;
  }
  const record = entry as Record<string, unknown>;
  const issue = readString(record, "issue");
  if (issue === null) {
    return null;
  }
  return {
    issue,
    suggestion: readString(record, "suggestion") ?? "",
    priority: readString(record, "priority") ?? "medium",
  };
}

/** Flattens the recommendations Json (array, or grouped object of arrays). */
function toRecommendations(value: unknown): readonly Recommendation[] {
  if (Array.isArray(value)) {
    return value.map(toRecommendation).filter((rec): rec is Recommendation => rec !== null);
  }
  if (typeof value === "object" && value !== null) {
    const groups = Object.values(value as Record<string, unknown>);
    return groups
      .flatMap((group): unknown[] => (Array.isArray(group) ? group : []))
      .map(toRecommendation)
      .filter((rec): rec is Recommendation => rec !== null);
  }
  return [];
}

/** Maps a recommendation priority to a semantic badge class. */
function priorityClass(priority: string): string {
  if (priority === "high") {
    return "bg-destructive/10 text-destructive";
  }
  if (priority === "low") {
    return "bg-muted text-muted-foreground";
  }
  return "bg-primary/10 text-primary";
}

/** Renders the full AI analysis for a competitor email. */
export function EmailAnalysisPanel({ analysis }: EmailAnalysisPanelProps): ReactElement {
  const recommendations = toRecommendations(analysis.recommendations);
  const triggers = toStringList(analysis.emotional_triggers);
  const insights = toStringList(analysis.key_insights);
  const proof = toStringList(analysis.proof_elements);
  const hasScores =
    analysis.subject_line_score !== null ||
    analysis.copy_quality_score !== null ||
    analysis.cta_score !== null;

  return (
    <div className="flex flex-col gap-4" data-testid="email-analysis-panel">
      {/* Summary scores */}
      <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <ScoreBadge label="Overall" score={analysis.overall_score} max={10} compact />
          <ScoreBadge label="Subject" score={analysis.subject_line_score} max={100} compact />
          <ScoreBadge label="Copy" score={analysis.copy_quality_score} max={100} compact />
          <ScoreBadge label="CTA" score={analysis.cta_score} max={100} compact />
        </div>
      </section>

      {/* Detailed scores + feedback */}
      {hasScores ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <SparklesIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            Detailed scores &amp; feedback
          </h3>
          <div className="flex flex-col gap-6">
            <ScoreBadge
              label="Subject line"
              score={analysis.subject_line_score}
              feedback={analysis.subject_line_feedback}
            />
            <ScoreBadge
              label="Copy quality"
              score={analysis.copy_quality_score}
              feedback={analysis.copy_quality_feedback}
            />
            <ScoreBadge
              label="CTA effectiveness"
              score={analysis.cta_score}
              feedback={analysis.cta_feedback}
            />
          </div>
        </section>
      ) : null}

      {/* Recommendations */}
      {recommendations.length > 0 ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <LightBulbIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            Recommendations
          </h3>
          <ul className="flex flex-col gap-3">
            {recommendations.map((rec, index) => (
              <li key={`${rec.issue}-${index.toString()}`} className="rounded-md bg-muted p-3">
                <div className="mb-1 flex items-start gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${priorityClass(rec.priority)}`}
                  >
                    {rec.priority}
                  </span>
                  <p className="flex-1 text-sm font-medium text-card-foreground">{rec.issue}</p>
                </div>
                {rec.suggestion !== "" ? (
                  <p className="ml-2 text-sm text-muted-foreground">{rec.suggestion}</p>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Copy mechanics */}
      <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
        <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <Cog6ToothIcon aria-hidden="true" className="h-5 w-5 text-primary" />
          Copy mechanics
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <h4 className="mb-2 text-sm font-semibold">Framework</h4>
            <span className="inline-block rounded-full bg-primary/10 px-2 py-0.5 text-sm text-primary">
              {analysis.copy_framework ?? "Unknown"}
            </span>
          </div>
          <div>
            <h4 className="mb-2 text-sm font-semibold">Hook type</h4>
            <span className="inline-block rounded-full border px-2 py-0.5 text-sm capitalize">
              {analysis.hook_type ?? "Unknown"}
            </span>
          </div>
          {analysis.cta_primary !== null && analysis.cta_primary !== "" ? (
            <div className="md:col-span-2">
              <h4 className="mb-2 text-sm font-semibold">Primary CTA</h4>
              <p className="rounded-md bg-muted p-3 text-sm">{analysis.cta_primary}</p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Offer */}
      {analysis.offer_detected === true ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <TagIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            Offer details
          </h3>
          <div className="flex flex-col gap-3 text-sm">
            {typeof analysis.offer_price === "number" ? (
              <div className="flex items-center justify-between rounded-md bg-muted p-3">
                <span className="text-muted-foreground">Price</span>
                <span className="text-lg font-bold">${analysis.offer_price}</span>
              </div>
            ) : null}
            <div className="flex items-center justify-between rounded-md bg-muted p-3">
              <span className="text-muted-foreground">Type</span>
              <span className="font-medium capitalize">{analysis.offer_type ?? "Unknown"}</span>
            </div>
            <div className="flex items-center justify-between rounded-md bg-muted p-3">
              <span className="text-muted-foreground">Urgency</span>
              <span className="rounded-full border px-2 py-0.5 capitalize">
                {analysis.urgency_level ?? "None"}
              </span>
            </div>
          </div>
        </section>
      ) : null}

      {/* Emotional triggers */}
      {triggers.length > 0 ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <BoltIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            Emotional triggers ({triggers.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {triggers.map((trigger, index) => (
              <span
                key={`${trigger}-${index.toString()}`}
                className="rounded-full bg-muted px-2 py-0.5 text-sm capitalize"
              >
                {trigger}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {/* Proof elements */}
      {proof.length > 0 ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 text-lg font-semibold">Proof elements ({proof.length})</h3>
          <div className="flex flex-wrap gap-2">
            {proof.map((item, index) => (
              <span
                key={`${item}-${index.toString()}`}
                className="rounded-full border px-2 py-0.5 text-sm"
              >
                {item}
              </span>
            ))}
          </div>
        </section>
      ) : null}

      {/* Key insights */}
      {insights.length > 0 ? (
        <section className="rounded-lg border bg-card p-4 text-card-foreground md:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
            <SparklesIcon aria-hidden="true" className="h-5 w-5 text-primary" />
            Key insights
          </h3>
          <ul className="flex flex-col gap-2 text-sm">
            {insights.map((insight, index) => (
              <li
                key={`${insight}-${index.toString()}`}
                className="flex items-start gap-2 rounded-md bg-muted p-3"
              >
                <span aria-hidden="true">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
