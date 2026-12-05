/**
 * @file Industry template gallery — presentational template picker.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: lists the industry templates (grouped by category) plus a
 * "start from scratch" option. Selection flows up via callbacks; the page seeds
 * the business-info form from the chosen template.
 */
import { SparklesIcon } from "@heroicons/react/24/outline";
import { useMemo, useState, type ReactElement } from "react";
import {
  getAllTemplates,
  getTemplateCategories,
  type IndustryTemplate,
} from "./industryTemplates";

/** Props for {@link TemplateGallery}. */
export interface TemplateGalleryProps {
  /** Picks a template to seed the business-info form. */
  onSelectTemplate: (template: IndustryTemplate) => void;
  /** Skips templates and starts from a blank form. */
  onStartFromScratch: () => void;
}

/** Renders the template gallery with category filtering. */
export function TemplateGallery({
  onSelectTemplate,
  onStartFromScratch,
}: TemplateGalleryProps): ReactElement {
  const categories = useMemo(() => ["All", ...getTemplateCategories()], []);
  const templates = useMemo(() => getAllTemplates(), []);
  const [activeCategory, setActiveCategory] = useState("All");

  const visible = useMemo(
    () =>
      activeCategory === "All"
        ? templates
        : templates.filter((template) => template.category === activeCategory),
    [templates, activeCategory],
  );

  return (
    <section
      className="flex flex-col gap-6 rounded-lg border bg-card p-6 text-card-foreground"
      aria-label="Choose an industry template"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Start with an industry template</h2>
          <p className="text-sm text-muted-foreground">
            Pick a template to pre-fill best practices, or start from scratch.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartFromScratch}
          className="inline-flex items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SparklesIcon className="h-4 w-4" aria-hidden="true" />
          Start from scratch
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Template categories">
        {categories.map((category) => {
          const active = category === activeCategory;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveCategory(category);
              }}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                active
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:bg-muted/70"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>

      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((template) => (
          <li key={template.id}>
            <button
              type="button"
              onClick={() => {
                onSelectTemplate(template);
              }}
              className="flex h-full w-full flex-col gap-2 rounded-lg border border-border p-4 text-left transition-colors hover:border-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="text-xl">
                  {template.icon}
                </span>
                <span className="text-sm font-semibold">{template.name}</span>
              </span>
              <span className="text-xs text-muted-foreground">{template.description}</span>
              <span className="mt-auto inline-flex w-fit rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                {template.category}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
