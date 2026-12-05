/**
 * @file Suno Studio React Query bindings.
 * @layer feature:suno-studio (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation (music/lyrics) is a mutation — a user-triggered side effect that
 * starts a provider job, so it is intentionally uncached. Status polling IS a
 * query: it is keyed by task id and refetched on an interval until the provider
 * reaches a terminal state. Keys stay under the shared ["v2", ...] namespace.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  checkSunoStatus,
  generateLyrics,
  generateMusic,
  type LyricsInput,
  type LyricsJob,
  type MusicInput,
  type MusicJob,
  type SunoStatusResult,
} from "./api";
import { POLL_INTERVAL_MS, isTerminalStatus } from "./constants";

/** Namespaced React Query keys for the suno-studio feature. */
export const sunoStudioKeys = {
  /** Root key for every suno-studio entry. */
  root: ["v2", "sunoStudio"] as const,
  /** Mutation key for a music generate run. */
  generateMusic: ["v2", "sunoStudio", "generateMusic"] as const,
  /** Mutation key for a lyrics generate run. */
  generateLyrics: ["v2", "sunoStudio", "generateLyrics"] as const,
  /** Query key for polling a task's status. */
  status: (taskId: string): readonly [string, string, string, string] => [
    "v2",
    "sunoStudio",
    "status",
    taskId,
  ],
};

/** Mutation that starts a music generation job from a {@link MusicInput}. */
export function useGenerateMusic(): UseMutationResult<MusicJob, Error, MusicInput> {
  return useMutation<MusicJob, Error, MusicInput>({
    mutationKey: sunoStudioKeys.generateMusic,
    mutationFn: generateMusic,
  });
}

/** Mutation that starts a lyrics generation job from a {@link LyricsInput}. */
export function useGenerateLyrics(): UseMutationResult<LyricsJob, Error, LyricsInput> {
  return useMutation<LyricsJob, Error, LyricsInput>({
    mutationKey: sunoStudioKeys.generateLyrics,
    mutationFn: generateLyrics,
  });
}

/**
 * Polls the status of `taskId` until it reaches a terminal state. Pass `null`
 * to disable the query (before any job has started).
 */
export function useSunoStatus(taskId: string | null): UseQueryResult<SunoStatusResult> {
  return useQuery({
    queryKey: taskId === null ? sunoStudioKeys.status("idle") : sunoStudioKeys.status(taskId),
    queryFn: taskId === null ? skipToken : () => checkSunoStatus(taskId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status !== undefined && isTerminalStatus(status) ? false : POLL_INTERVAL_MS;
    },
  });
}
