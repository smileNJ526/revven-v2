/**
 * @file Live chapter-streaming orchestrator: drives the sequential, resumable
 *   chapter-writing loop with pause/resume and bounded exponential-backoff retry.
 * @layer feature:ebook-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Wraps the api-layer {@link streamChapter} service (the only Supabase/edge
 * touchpoint). This hook owns UI-only concerns: the chapter cursor, the
 * incremental streamed text, pause/resume via an AbortController, retry with
 * backoff, resume-from-existing-chapters, and per-chapter persistence through
 * the injected `onChapter`/`onComplete` callbacks. It never touches Supabase.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/v2/api/errors";
import {
  fetchKnowledgeBaseContext,
  streamChapter,
  type ChapterContent,
  type EbookDraft,
} from "./api";
import { MAX_CHAPTER_RETRIES } from "./constants";

/** Minimum chapter length (chars) accepted before advancing. */
const MIN_CHAPTER_LENGTH = 200;
/** Delay before starting the next chapter (ms). */
const NEXT_CHAPTER_DELAY_MS = 800;

/** Configuration for {@link useChapterStreaming}. */
export interface ChapterStreamingConfig {
  /** The project being written (TOC drives the loop). */
  readonly draft: EbookDraft;
  /** Called after each chapter completes with the full chapter list so far. */
  readonly onChapters: (chapters: readonly ChapterContent[]) => void;
  /** Called once every chapter is written. */
  readonly onComplete: (chapters: readonly ChapterContent[]) => void;
}

/** The reactive state and controls returned by {@link useChapterStreaming}. */
export interface ChapterStreamingState {
  /** Chapters written so far. */
  readonly chapters: readonly ChapterContent[];
  /** Zero-based index of the chapter currently being written. */
  readonly currentIndex: number;
  /** Total chapters to write (TOC length). */
  readonly total: number;
  /** Live streamed content for the in-flight chapter. */
  readonly streamingContent: string;
  /** True while a chapter request is streaming. */
  readonly isGenerating: boolean;
  /** True while paused (also set when retries are exhausted). */
  readonly isPaused: boolean;
  /** Current retry attempt for the in-flight chapter (0 when none). */
  readonly retryCount: number;
  /** The last unrecoverable error, or null. */
  readonly error: ApiError | null;
  /** True once every chapter is written. */
  readonly isComplete: boolean;
  /** Toggles pause; resuming restarts the loop from the cursor. */
  readonly togglePause: () => void;
  /** Discards the last completed chapter and rewrites it. */
  readonly regenerateCurrent: () => void;
}

function summarize(chapters: readonly ChapterContent[], upToIndex: number): string {
  return chapters
    .slice(0, upToIndex)
    .map((ch) => `Chapter ${ch.chapterNumber.toString()}: ${ch.title}`)
    .join("\n");
}

function backoffMs(retry: number): number {
  return Math.min(2000 * 2 ** retry, 15000);
}

/**
 * Runs the sequential chapter-writing loop for `config.draft`, resuming from any
 * chapters already present. Exposes live progress and pause/resume/regenerate
 * controls; persistence is delegated to the caller via `onChapters`.
 */
export function useChapterStreaming(config: ChapterStreamingConfig): ChapterStreamingState {
  const toc = config.draft.tableOfContents;
  const total = toc.length;
  const existing = config.draft.chapters;

  const [chapters, setChapters] = useState<readonly ChapterContent[]>(existing);
  const [currentIndex, setCurrentIndex] = useState(existing.length);
  const [streamingContent, setStreamingContent] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);
  const [isComplete, setIsComplete] = useState(existing.length >= total && total > 0);

  // Refs mirror state for use inside the async loop without stale closures.
  const chaptersRef = useRef<readonly ChapterContent[]>(existing);
  const pausedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busyRef = useRef(false);
  const startedRef = useRef(false);

  // Latest callbacks without retriggering the loop.
  const onChaptersRef = useRef(config.onChapters);
  const onCompleteRef = useRef(config.onComplete);
  onChaptersRef.current = config.onChapters;
  onCompleteRef.current = config.onComplete;
  const draftRef = useRef(config.draft);
  draftRef.current = config.draft;

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const generateAt = useCallback(
    async (index: number, retry: number): Promise<void> => {
      if (pausedRef.current || busyRef.current || index >= total) {
        return;
      }
      const chapter = toc[index];
      if (chapter === undefined) {
        return;
      }
      busyRef.current = true;
      setIsGenerating(true);
      setStreamingContent("");
      setRetryCount(retry);
      setError(null);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        let knowledgeBaseContent = "";
        const draft = draftRef.current;
        if (draft.kbId !== null && draft.kbId !== "") {
          try {
            knowledgeBaseContent = await fetchKnowledgeBaseContext({
              query: `${draft.topic} ${chapter.title} ${chapter.description}`,
              kbId: draft.kbId,
            });
          } catch {
            knowledgeBaseContent = "";
          }
        }

        const content = await streamChapter(
          {
            draft,
            chapter,
            totalChapters: total,
            previousSummary: summarize(chaptersRef.current, index),
            knowledgeBaseContent,
          },
          (partial) => {
            setStreamingContent(partial);
          },
          controller.signal,
        );

        if (controller.signal.aborted) {
          return;
        }
        if (content.length < MIN_CHAPTER_LENGTH) {
          throw new ApiError(
            `Chapter generation returned too little content (${content.length.toString()} chars).`,
            "insufficient_content",
          );
        }

        const newChapter: ChapterContent = {
          chapterNumber: chapter.chapterNumber,
          title: chapter.title,
          content,
        };
        const updated = [...chaptersRef.current, newChapter];
        chaptersRef.current = updated;
        setChapters(updated);
        setStreamingContent("");
        setRetryCount(0);
        onChaptersRef.current(updated);

        const nextIndex = index + 1;
        setCurrentIndex(nextIndex);
        busyRef.current = false;
        setIsGenerating(false);

        if (nextIndex >= total) {
          setIsComplete(true);
          onCompleteRef.current(updated);
          return;
        }
        clearTimer();
        timerRef.current = setTimeout(() => {
          void generateAt(nextIndex, 0);
        }, NEXT_CHAPTER_DELAY_MS);
      } catch (caught) {
        busyRef.current = false;
        setIsGenerating(false);
        if (controller.signal.aborted) {
          return;
        }
        const normalized = caught instanceof ApiError ? caught : new ApiError("Chapter generation failed.");
        if (retry < MAX_CHAPTER_RETRIES) {
          clearTimer();
          timerRef.current = setTimeout(() => {
            void generateAt(index, retry + 1);
          }, backoffMs(retry));
        } else {
          setError(normalized);
          pausedRef.current = true;
          setIsPaused(true);
        }
      }
    },
    [toc, total, clearTimer],
  );

  // Kick off (or resume) generation once on mount.
  useEffect(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;
    if (total === 0) {
      return;
    }
    if (existing.length >= total) {
      setIsComplete(true);
      onCompleteRef.current(existing);
      return;
    }
    void generateAt(existing.length, 0);
    return () => {
      abortRef.current?.abort();
      clearTimer();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePause = useCallback(() => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setIsPaused(next);
    if (next) {
      abortRef.current?.abort();
      clearTimer();
      busyRef.current = false;
      setIsGenerating(false);
      setStreamingContent("");
    } else {
      setError(null);
      void generateAt(chaptersRef.current.length, 0);
    }
  }, [clearTimer, generateAt]);

  const regenerateCurrent = useCallback(() => {
    if (busyRef.current || chaptersRef.current.length === 0) {
      return;
    }
    const trimmed = chaptersRef.current.slice(0, -1);
    chaptersRef.current = trimmed;
    setChapters(trimmed);
    setIsComplete(false);
    setError(null);
    pausedRef.current = false;
    setIsPaused(false);
    const target = trimmed.length;
    setCurrentIndex(target);
    void generateAt(target, 0);
  }, [generateAt]);

  return {
    chapters,
    currentIndex,
    total,
    streamingContent,
    isGenerating,
    isPaused,
    retryCount,
    error,
    isComplete,
    togglePause,
    regenerateCurrent,
  };
}
