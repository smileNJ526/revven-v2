/**
 * @file Landing Page Studio template gallery — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: it lists the starter templates with style/industry filters
 * (local UI state only) and reports the chosen template back through `onSelect`.
 * The page owns which template is selected and whether template colors are
 * auto-applied. Previews are rendered from each template's colors, so no
 * thumbnail assets are required.
 */
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { useMemo, useState, type ReactElement } from "react";
import type { LandingPageTemplate } from "./templates";

/** Props for {@link TemplateGallery}. */
export interface TemplateGalleryProps {
  /** Templates to display. */
  templates: readonly LandingPageTemplate[];
  /** Id of the currently selected template. */
  selectedId: string;
  /** Called with the chosen template when a card is clicked. */
  onSelect: (template: LandingPageTemplate) => void;
}

const ALL = "All";

/** Filterable grid of starter templates. */
export function TemplateGallery({
  templates,
  selectedId,
  onSelect,
}: TemplateGalleryProps): ReactElement {
  const [style, setStyle] = useState(ALL);
  const [industry, setIndustry] = useState(ALL);

  const styles = useMemo(
    () => [ALL, ...Array.from(new Set(templates.map((template) => template.style)))],
    [templates],
  );
  const industries = useMemo(
    () => [ALL, ...Array.from(new Set(templates.flatMap((template) => template.industry)))],
    [templates],
  );

  const visible = useMemo(
    () =>
      templates.filter(
        (template) =>
          (style === ALL || template.style === style) &&
          (industry === ALL || template.industry.includes(industry)),
      ),
    [templates, style, industry],
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-4">
        <div>
          <label htmlFor="lps-filter-style" className="block text-xs font-medium text-muted-foreground">
            Style
          </label>
          <select
            id="lps-filter-style"
            value={style}
            onChange={(event) => {
              setStyle(event.target.value);
            }}
            className="mt-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {styles.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label
            htmlFor="lps-filter-industry"
            className="block text-xs font-medium text-muted-foreground"
          >
            Industry
          </label>
          <select
            id="lps-filter-industry"
            value={industry}
            onChange={(event) => {
              setIndustry(event.target.value);
            }}
            className="mt-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {industries.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="rounded-lg border bg-card p-8 text-center text-sm text-muted-foreground">
          No templates match those filters.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((template) => {
            const isSelected = template.id === selectedId;
            return (
              <li key={template.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelect(template);
                  }}
                  aria-pressed={isSelected}
                  className={
                    isSelected
                      ? "flex w-full flex-col overflow-hidden rounded-lg border-2 border-primary bg-card text-left text-card-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      : "flex w-full flex-col overflow-hidden rounded-lg border border-border bg-card text-left text-card-foreground shadow-sm transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  }
                >
                  <span
                    aria-hidden="true"
                    className="relative flex h-28 items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${template.defaultColors.primary}, ${template.defaultColors.secondary})`,
                    }}
                  >
                    <span className="text-lg font-bold tracking-wide text-white/95">
                      {template.name}
                    </span>
                    {isSelected && (
                      <CheckCircleIcon className="absolute right-2 top-2 h-6 w-6 text-white" />
                    )}
                  </span>
                  <span className="flex flex-col gap-1 p-4">
                    <span className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{template.name}</span>
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {template.conversionRate} avg
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">{template.style}</span>
                    <span className="mt-1 text-xs text-muted-foreground">{template.description}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
