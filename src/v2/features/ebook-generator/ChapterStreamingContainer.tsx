/**
 * @file Chapter-streaming container — mounts the streaming loop for the write step.
 * @layer feature:ebook-generator (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Thin wrapper so the streaming hook mounts only while the write step is shown
 * (starting generation on mount, aborting on unmount). It wires the streaming
 * state into the presentational {@link ChapterGenerationStep}; persistence flows
 * up via `onChaptersChange`/`onComplete` so the page's auto-save handles saving.
 */
import type { ReactElement } from "react";
import { ChapterGenerationStep } from "./ChapterGenerationStep";
import { useChapterStreaming } from "./useChapterStreaming";
import type { ChapterContent, EbookDraft } from "./api";

/** Props for {@link ChapterStreamingContainer}. */
export interface ChapterStreamingContainerProps {
  /** The project being written. */
  draft: EbookDraft;
  /** Called after each chapter with the full list so far (drives auto-save). */
  onChaptersChange: (chapters: readonly ChapterContent[]) => void;
  /** Called once every chapter is written. */
  onComplete: (chapters: readonly ChapterContent[]) => void;
  /** Advances to the manuscript review. */
  onContinue: () => void;
}

/** Runs the streaming hook and renders the live-writing step. */
export function ChapterStreamingContainer({
  draft,
  onChaptersChange,
  onComplete,
  onContinue,
}: ChapterStreamingContainerProps): ReactElement {
  const streaming = useChapterStreaming({
    draft,
    onChapters: onChaptersChange,
    onComplete,
  });

  return (
    <ChapterGenerationStep
      toc={draft.tableOfContents}
      chapters={streaming.chapters}
      currentIndex={streaming.currentIndex}
      streamingContent={streaming.streamingContent}
      isGenerating={streaming.isGenerating}
      isPaused={streaming.isPaused}
      retryCount={streaming.retryCount}
      error={streaming.error}
      isComplete={streaming.isComplete}
      onTogglePause={streaming.togglePause}
      onRegenerate={streaming.regenerateCurrent}
      onContinue={onContinue}
    />
  );
}
