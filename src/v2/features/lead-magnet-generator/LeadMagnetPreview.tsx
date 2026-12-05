/**
 * @file Structured lead-magnet preview — presentational document renderer.
 * @layer feature:lead-magnet-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the generated document (cover, introduction, sections
 * with pro-tip callouts, and conclusion) with right-to-left support driven by
 * the target language.
 */
import { LightBulbIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { StructuredLeadMagnetContent } from "./api";
import { isRtl } from "./constants";

/** Props for {@link LeadMagnetPreview}. */
export interface LeadMagnetPreviewProps {
  /** The generated content to display. */
  content: StructuredLeadMagnetContent;
  /** A cover image (data URL or hosted URL), or empty for a gradient fallback. */
  coverImage: string;
  /** The business name shown on the cover, or empty. */
  businessName: string;
  /** The target language code (drives RTL direction). */
  languageCode: string;
}

/** Renders a styled, print-like preview of the generated lead magnet. */
export function LeadMagnetPreview({
  content,
  coverImage,
  businessName,
  languageCode,
}: LeadMagnetPreviewProps): ReactElement {
  const rtl = isRtl(languageCode);
  return (
    <article
      dir={rtl ? "rtl" : "ltr"}
      className="overflow-hidden rounded-lg border bg-card text-card-foreground"
    >
      <header className="relative flex min-h-40 flex-col items-center justify-center gap-2 p-8 text-center">
        {coverImage !== "" ? (
          <img
            src={coverImage}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-primary/80 to-primary/40"
          />
        )}
        <span aria-hidden="true" className="absolute inset-0 bg-black/40" />
        <h1 className="relative z-10 text-2xl font-bold text-white drop-shadow">
          {content.title}
        </h1>
        {businessName !== "" && (
          <p className="relative z-10 text-sm font-medium text-white/90">{businessName}</p>
        )}
      </header>

      <div className="flex flex-col gap-8 p-6 sm:p-8">
        <section aria-label="Introduction" className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold text-primary">Introduction</h2>
          {[
            content.introduction.hook,
            content.introduction.problem,
            content.introduction.solution_preview,
          ]
            .filter((text) => text.trim() !== "")
            .map((text, index) => (
              <p key={index} className="text-sm leading-relaxed text-foreground/90">
                {text}
              </p>
            ))}
        </section>

        {content.main_sections.map((section, sectionIndex) => (
          <section key={sectionIndex} aria-label={section.section_title} className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold text-primary">{section.section_title}</h2>
            {section.section_description !== undefined && section.section_description !== "" && (
              <p className="text-sm text-muted-foreground">{section.section_description}</p>
            )}
            <div className="flex flex-col gap-4">
              {section.items.map((item, itemIndex) => (
                <div key={itemIndex} className="rounded-lg border bg-background p-4">
                  <h3 className="text-base font-semibold text-foreground">{item.item_title}</h3>
                  {item.why.trim() !== "" && (
                    <p className="mt-2 text-sm leading-relaxed text-foreground/90">{item.why}</p>
                  )}
                  {item.how.trim() !== "" && (
                    <p className="mt-2 text-sm leading-relaxed text-foreground/80">
                      <span className="font-medium text-foreground">How: </span>
                      {item.how}
                    </p>
                  )}
                  {item.example.trim() !== "" && (
                    <p className="mt-2 text-sm italic leading-relaxed text-muted-foreground">
                      {item.example}
                    </p>
                  )}
                  {item.pro_tip.trim() !== "" && (
                    <div className="mt-3 flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
                      <LightBulbIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <p className="text-sm">
                        <span className="font-semibold">Pro tip: </span>
                        {item.pro_tip}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}

        <section aria-label="Conclusion" className="flex flex-col gap-3 border-t pt-6">
          <h2 className="text-xl font-semibold text-primary">Conclusion</h2>
          {[
            content.conclusion.summary,
            content.conclusion.next_steps,
            content.conclusion.cta,
          ]
            .filter((text) => text.trim() !== "")
            .map((text, index) => (
              <p key={index} className="text-sm leading-relaxed text-foreground/90">
                {text}
              </p>
            ))}
        </section>
      </div>
    </article>
  );
}
