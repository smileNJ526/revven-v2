/**
 * @file A single day's content card with inline editing + image gen — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: owns local edit buffers and image load state only. Caption /
 * visual-concept saves and image generation are delegated to the page via
 * callbacks; the generated image URL flows back in through `day.imageUrl`.
 */
import {
  ClockIcon,
  DocumentDuplicateIcon,
  PencilSquareIcon,
  PhotoIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { CheckCircleIcon } from "@heroicons/react/24/solid";
import { useState, type ReactElement } from "react";
import { notify } from "@/v2/components/notifications/notify";
import type { CalendarDay } from "@/v2/features/content-calendar/types";

/** Props for {@link DayCard}. */
export interface DayCardProps {
  /** The day's generated content. */
  day: CalendarDay;
  /** The Late post id, if this day is already scheduled. */
  scheduledPostId?: string;
  /** True while this day's image is being generated. */
  isGeneratingImage: boolean;
  /** Generates a visual from the given prompt. */
  onGenerateImage: (prompt: string) => void;
  /** Persists an edited caption. */
  onUpdateCaption: (caption: string) => void;
  /** Persists an edited visual concept. */
  onUpdateVisualConcept: (concept: string) => void;
  /** Opens the scheduling flow for this day (with the current image). */
  onSchedule?: (imageUrl: string | undefined) => void;
}

const SECTION_LABEL =
  "mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";
const SMALL_BTN =
  "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50";
const TEXTAREA =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders one day of content with edit + image + schedule affordances. */
export function DayCard({
  day,
  scheduledPostId,
  isGeneratingImage,
  onGenerateImage,
  onUpdateCaption,
  onUpdateVisualConcept,
  onSchedule,
}: DayCardProps): ReactElement {
  const [editingCaption, setEditingCaption] = useState(false);
  const [caption, setCaption] = useState(day.caption);
  const [editingVisual, setEditingVisual] = useState(false);
  const [visual, setVisual] = useState(day.visualConcept);
  const isScheduled = scheduledPostId !== undefined && scheduledPostId !== "";

  async function copyCaption(): Promise<void> {
    try {
      await navigator.clipboard.writeText(day.caption);
      notify.success("Copied to clipboard", { description: "Caption copied." });
    } catch {
      notify.danger("Couldn't copy", { description: "Copy the caption manually." });
    }
  }

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-lg border bg-card text-card-foreground shadow-sm">
      <div className="h-1 w-full bg-primary" />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <header className="flex flex-col gap-1">
          <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-primary">
            {day.day}
          </span>
          <h3 className="text-base font-semibold leading-snug">{day.angle}</h3>
        </header>

        <div>
          <div className="flex items-center justify-between gap-2">
            <h4 className={SECTION_LABEL}>
              <PhotoIcon className="h-3.5 w-3.5" />
              Visual concept
            </h4>
            <div className="flex gap-1">
              {!editingVisual && (
                <button
                  type="button"
                  className={SMALL_BTN}
                  onClick={() => {
                    setEditingVisual(true);
                  }}
                >
                  <PencilSquareIcon className="h-3 w-3" />
                  Edit prompt
                </button>
              )}
              <button
                type="button"
                className={SMALL_BTN}
                disabled={isGeneratingImage}
                onClick={() => {
                  onGenerateImage(visual !== "" ? visual : day.visualConcept);
                }}
              >
                <SparklesIcon className="h-3 w-3" />
                {isGeneratingImage
                  ? "Generating…"
                  : day.imageUrl !== undefined && day.imageUrl !== ""
                    ? "Regenerate"
                    : "Create visual"}
              </button>
            </div>
          </div>
          {editingVisual ? (
            <div className="flex flex-col gap-2">
              <textarea
                className={`${TEXTAREA} min-h-[60px]`}
                value={visual}
                onChange={(event) => {
                  setVisual(event.target.value);
                }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className={`${SMALL_BTN} bg-primary text-primary-foreground hover:bg-primary/90`}
                  onClick={() => {
                    onUpdateVisualConcept(visual);
                    setEditingVisual(false);
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className={SMALL_BTN}
                  onClick={() => {
                    setVisual(day.visualConcept);
                    setEditingVisual(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{day.visualConcept}</p>
          )}

          {day.imageUrl !== undefined && day.imageUrl !== "" && (
            <div className="mt-2 overflow-hidden rounded-lg border">
              <img src={day.imageUrl} alt={day.visualConcept} className="h-auto w-full" />
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <h4 className={SECTION_LABEL}>Caption</h4>
            {!editingCaption && (
              <button
                type="button"
                className={SMALL_BTN}
                onClick={() => {
                  setEditingCaption(true);
                }}
              >
                <PencilSquareIcon className="h-3 w-3" />
                Edit
              </button>
            )}
          </div>
          {editingCaption ? (
            <div className="flex flex-col gap-2">
              <textarea
                className={`${TEXTAREA} min-h-[120px]`}
                value={caption}
                onChange={(event) => {
                  setCaption(event.target.value);
                }}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  className={`${SMALL_BTN} bg-primary text-primary-foreground hover:bg-primary/90`}
                  onClick={() => {
                    onUpdateCaption(caption);
                    setEditingCaption(false);
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className={SMALL_BTN}
                  onClick={() => {
                    setCaption(day.caption);
                    setEditingCaption(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-muted/50 p-3">
              <p className="whitespace-pre-line text-sm">{day.caption}</p>
            </div>
          )}
        </div>

        {day.hashtags !== undefined && day.hashtags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {day.hashtags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div>
          <h4 className={SECTION_LABEL}>Engagement angle</h4>
          <p className="text-sm">{day.engagementAngle}</p>
        </div>

        <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <ClockIcon className="h-4 w-4" />
          {day.bestPostTime}
        </div>

        <div className="mt-auto flex gap-2 pt-2">
          <button
            type="button"
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => {
              void copyCaption();
            }}
          >
            <DocumentDuplicateIcon className="h-4 w-4" />
            Copy
          </button>
          {onSchedule !== undefined && (
            <button
              type="button"
              disabled={isScheduled}
              onClick={() => {
                onSchedule(day.imageUrl);
              }}
              className={`inline-flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70 ${
                isScheduled
                  ? "border text-muted-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary/90"
              }`}
            >
              {isScheduled ? (
                <>
                  <CheckCircleIcon className="h-4 w-4" />
                  Scheduled
                </>
              ) : (
                "Schedule"
              )}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
