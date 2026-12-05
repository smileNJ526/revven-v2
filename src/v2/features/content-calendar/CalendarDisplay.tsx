/**
 * @file Weekly calendar grid + strategy notes — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders the strategy summary and a {@link DayCard} per day,
 * routing per-day edits, image generation, and scheduling up to the page.
 */
import type { ReactElement } from "react";
import { DayCard } from "@/v2/features/content-calendar/DayCard";
import type { CalendarDay, GeneratedCalendar } from "@/v2/features/content-calendar/types";

/** Props for {@link CalendarDisplay}. */
export interface CalendarDisplayProps {
  /** The calendar to render. */
  calendar: GeneratedCalendar;
  /** Maps a weekday name to a scheduled Late post id. */
  scheduledMap: ReadonlyMap<string, string>;
  /** The index of the day whose image is generating, or null. */
  generatingIndex: number | null;
  /** Generates a visual for the day at `index`. */
  onGenerateImage: (index: number, prompt: string) => void;
  /** Applies a partial update to the day at `index`. */
  onUpdateDay: (index: number, patch: Partial<CalendarDay>) => void;
  /** Opens scheduling for the day at `index`, if scheduling is enabled. */
  onSchedule?: (index: number, imageUrl: string | undefined) => void;
}

/** Renders the strategy notes and the seven-day grid. */
export function CalendarDisplay({
  calendar,
  scheduledMap,
  generatingIndex,
  onGenerateImage,
  onUpdateDay,
  onSchedule,
}: CalendarDisplayProps): ReactElement {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-lg border bg-card p-5 text-card-foreground">
        <h3 className="text-sm font-semibold">
          {calendar.businessName} · {calendar.weekRange}
        </h3>
        <dl className="mt-3 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Content mix
            </dt>
            <dd className="mt-0.5 text-sm">{calendar.strategyNotes.contentMix}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Key themes
            </dt>
            <dd className="mt-0.5 text-sm">{calendar.strategyNotes.keyThemes}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Conversion path
            </dt>
            <dd className="mt-0.5 text-sm">{calendar.strategyNotes.conversionPath}</dd>
          </div>
        </dl>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {calendar.days.map((day, index) => (
          <DayCard
            key={`${day.day}-${String(index)}`}
            day={day}
            scheduledPostId={scheduledMap.get(day.day)}
            isGeneratingImage={generatingIndex === index}
            onGenerateImage={(prompt) => {
              onGenerateImage(index, prompt);
            }}
            onUpdateCaption={(caption) => {
              onUpdateDay(index, { caption });
            }}
            onUpdateVisualConcept={(visualConcept) => {
              onUpdateDay(index, { visualConcept });
            }}
            onSchedule={
              onSchedule === undefined
                ? undefined
                : (imageUrl) => {
                    onSchedule(index, imageUrl);
                  }
            }
          />
        ))}
      </div>
    </div>
  );
}
