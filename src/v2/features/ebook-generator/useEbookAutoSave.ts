/**
 * @file Debounced auto-save with flush-on-exit for the ebook wizard.
 * @layer feature:ebook-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Persistence is delegated to the injected `save` callback (an api-backed
 * mutation) — this hook owns only the debounce timer, the save-status
 * affordance, and flushing any pending write when the tab closes or the
 * component unmounts, so navigating away mid-flow never loses progress.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AUTO_SAVE_DEBOUNCE_MS } from "./constants";
import type { EbookDraft } from "./api";

/** The visible save state for the wizard's status affordance. */
export type SaveStatus = "idle" | "saving" | "saved" | "error";

/** Configuration for {@link useEbookAutoSave}. */
export interface EbookAutoSaveConfig {
  /** The current draft to persist on change. */
  readonly draft: EbookDraft;
  /** When false, no save is scheduled (e.g. before a title/topic exists). */
  readonly canSave: boolean;
  /** Persists the draft, resolving with the (possibly new) project id. */
  readonly save: (draft: EbookDraft) => Promise<string>;
  /** Called with the saved id (used to adopt a new id after the first insert). */
  readonly onSaved: (id: string) => void;
}

/** The reactive save status plus a manual flush trigger. */
export interface EbookAutoSaveState {
  /** Current save status for display. */
  readonly status: SaveStatus;
  /** Forces an immediate save of the latest draft (used before navigation). */
  readonly flush: () => void;
}

/** Serializes only the persisted-relevant fields, to detect real changes. */
function fingerprint(draft: EbookDraft): string {
  return JSON.stringify({
    t: draft.title,
    a: draft.authorName,
    to: draft.topic,
    ta: draft.targetAudience,
    tn: draft.tone,
    ce: draft.ctaEnabled,
    ct: draft.ctaText,
    cu: draft.ctaUrl,
    cov: draft.bookCoverUrl,
    toc: draft.tableOfContents,
    ch: draft.chapters,
    st: draft.currentStep,
    stat: draft.status,
  });
}

/**
 * Auto-saves `config.draft` after {@link AUTO_SAVE_DEBOUNCE_MS} of inactivity
 * and flushes any pending write on unmount or tab close.
 */
export function useEbookAutoSave(config: EbookAutoSaveConfig): EbookAutoSaveState {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string | null>(null);
  const pendingRef = useRef(false);

  const draftRef = useRef(config.draft);
  draftRef.current = config.draft;
  const saveRef = useRef(config.save);
  saveRef.current = config.save;
  const onSavedRef = useRef(config.onSaved);
  onSavedRef.current = config.onSaved;

  const runSave = useCallback(async (): Promise<void> => {
    if (!pendingRef.current) {
      return;
    }
    pendingRef.current = false;
    const draft = draftRef.current;
    const snapshot = fingerprint(draft);
    setStatus("saving");
    try {
      const id = await saveRef.current(draft);
      lastSavedRef.current = snapshot;
      if (draft.id === null) {
        onSavedRef.current(id);
      }
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }, []);

  const flush = useCallback((): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    void runSave();
  }, [runSave]);

  const current = fingerprint(config.draft);
  useEffect(() => {
    if (!config.canSave) {
      return;
    }
    if (lastSavedRef.current === current) {
      return;
    }
    pendingRef.current = true;
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      void runSave();
    }, AUTO_SAVE_DEBOUNCE_MS);
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [current, config.canSave, runSave]);

  // Flush pending writes when the tab is hidden/closed.
  useEffect(() => {
    function handleBeforeUnload(): void {
      if (pendingRef.current) {
        void runSave();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      if (pendingRef.current) {
        void runSave();
      }
    };
  }, [runSave]);

  return { status, flush };
}
