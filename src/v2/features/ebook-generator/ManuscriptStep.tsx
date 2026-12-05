/**
 * @file Manuscript review step — presentational; edit, reorder, and illustrate.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: edits chapter title/content, reorders chapters, and appends
 * uploaded images as Markdown; image upload is delegated to the page.
 */
import { useRef, useState, type ReactElement } from "react";
import type { ChapterContent } from "./api";

/** Props for {@link ManuscriptStep}. */
export interface ManuscriptStepProps {
  /** The book title. */
  title: string;
  /** The written chapters. */
  chapters: readonly ChapterContent[];
  /** True while an image upload is in flight. */
  isUploading: boolean;
  /** Emits an updated chapter list. */
  onChaptersChange: (chapters: readonly ChapterContent[]) => void;
  /** Uploads an image file, resolving with its public URL. */
  onUploadImage: (file: File) => Promise<string>;
  /** Advances to export & share. */
  onNext: () => void;
  /** Returns to chapter generation. */
  onBack: () => void;
}

const CARD_CLASS = "flex flex-col gap-5 rounded-lg border bg-card p-6 text-card-foreground";

/** Renders the manuscript review/edit step. */
export function ManuscriptStep({
  title,
  chapters,
  isUploading,
  onChaptersChange,
  onUploadImage,
  onNext,
  onBack,
}: ManuscriptStepProps): ReactElement {
  const [activeIndex, setActiveIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const active = chapters[activeIndex];

  function updateActive(patch: Partial<ChapterContent>): void {
    onChaptersChange(chapters.map((ch, i) => (i === activeIndex ? { ...ch, ...patch } : ch)));
  }

  function move(direction: -1 | 1): void {
    const target = activeIndex + direction;
    if (target < 0 || target >= chapters.length) {
      return;
    }
    const next = [...chapters];
    const moved = next[activeIndex];
    const swap = next[target];
    if (moved === undefined || swap === undefined) {
      return;
    }
    next[activeIndex] = swap;
    next[target] = moved;
    onChaptersChange(next.map((ch, i) => ({ ...ch, chapterNumber: i + 1 })));
    setActiveIndex(target);
  }

  async function handleFile(file: File): Promise<void> {
    if (active === undefined) {
      return;
    }
    const url = await onUploadImage(file);
    updateActive({ content: `${active.content}\n\n![${file.name}](${url})\n` });
  }

  return (
    <section className={CARD_CLASS} aria-label="Review manuscript">
      <div>
        <h2 className="text-lg font-semibold">Review your manuscript</h2>
        <p className="text-sm text-muted-foreground">
          Edit any chapter, reorder them, or drop in images before you export.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Chapters" className="flex flex-col gap-1">
          {chapters.map((chapter, index) => (
            <button
              key={chapter.chapterNumber}
              type="button"
              onClick={() => {
                setActiveIndex(index);
              }}
              className={`truncate rounded-md px-3 py-2 text-left text-sm transition-colors ${
                index === activeIndex
                  ? "bg-primary/10 font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {chapter.chapterNumber}. {chapter.title}
            </button>
          ))}
        </nav>

        {active !== undefined ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={active.title}
                onChange={(event) => {
                  updateActive({ title: event.target.value });
                }}
                aria-label="Chapter title"
                className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button
                type="button"
                onClick={() => {
                  move(-1);
                }}
                disabled={activeIndex === 0}
                aria-label="Move chapter up"
                className="rounded border px-2 py-1.5 text-xs transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => {
                  move(1);
                }}
                disabled={activeIndex === chapters.length - 1}
                aria-label="Move chapter down"
                className="rounded border px-2 py-1.5 text-xs transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => {
                  fileInputRef.current?.click();
                }}
                disabled={isUploading}
                className="rounded-md border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isUploading ? "Uploading…" : "Add image"}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file !== undefined) {
                    void handleFile(file);
                  }
                  event.target.value = "";
                }}
              />
            </div>
            <textarea
              value={active.content}
              rows={18}
              onChange={(event) => {
                updateActive({ content: event.target.value });
              }}
              aria-label="Chapter content"
              className="block w-full resize-y rounded-md border border-input bg-background px-3 py-2 font-mono text-sm leading-relaxed shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No chapters to display.</p>
        )}
      </div>

      <div className="flex justify-between gap-3 border-t pt-4">
        <button
          type="button"
          onClick={onBack}
          className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Back
        </button>
        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Export &amp; share “{title === "" ? "your book" : title}”
        </button>
      </div>
    </section>
  );
}
