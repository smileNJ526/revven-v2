/**
 * @file Transcription React Query bindings.
 * @layer feature:transcription (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mutations (transcribe, translate, save, delete) are user-triggered side
 * effects — uncached, fresh per invocation. The saved-list query is cached
 * under a namespaced key and is invalidated by save/delete mutations so the
 * UI stays consistent without a full page refresh.
 */
import {
  useMutation,
  useQuery,
  useQueryClient,
  skipToken,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  deleteTranscription,
  listTranscriptions,
  saveTranscription,
  transcribeAudio,
  translateText,
  type SaveTranscriptionInput,
  type TranscribeInput,
  type TranslateInput,
  type TranscriptionRow,
} from "./api";

// ---------------------------------------------------------------------------
// Key registry
// ---------------------------------------------------------------------------

/** Namespaced React Query keys for the transcription feature. */
export const transcriptionKeys = {
  /** Root key for all transcription entries. */
  root: ["v2", "transcription"] as const,
  /** Query key for the saved-transcriptions list for a given user. */
  list: (userId: string) => ["v2", "transcription", "list", userId] as const,
  /** Mutation key for a transcribe run. */
  transcribe: ["v2", "transcription", "transcribe"] as const,
  /** Mutation key for a translate run. */
  translate: ["v2", "transcription", "translate"] as const,
  /** Mutation key for saving a transcription. */
  save: ["v2", "transcription", "save"] as const,
  /** Mutation key for deleting a transcription. */
  delete: ["v2", "transcription", "delete"] as const,
};

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

/**
 * Mutation that calls the `transcribe-audio` edge function.
 * Returns the transcript string on success; throws {@link ApiError} on failure.
 */
export function useTranscribeAudio(): UseMutationResult<string, Error, TranscribeInput> {
  return useMutation<string, Error, TranscribeInput>({
    mutationKey: transcriptionKeys.transcribe,
    mutationFn: transcribeAudio,
  });
}

/**
 * Mutation that calls the `translate-text` edge function.
 * Returns the translated string on success; throws {@link ApiError} on failure.
 */
export function useTranslateText(): UseMutationResult<string, Error, TranslateInput> {
  return useMutation<string, Error, TranslateInput>({
    mutationKey: transcriptionKeys.translate,
    mutationFn: translateText,
  });
}

/**
 * Mutation that persists a completed transcription to the database.
 * Invalidates the saved-list query on success so the list auto-refreshes.
 */
export function useSaveTranscription(): UseMutationResult<
  TranscriptionRow,
  Error,
  SaveTranscriptionInput
> {
  const queryClient = useQueryClient();
  return useMutation<TranscriptionRow, Error, SaveTranscriptionInput>({
    mutationKey: transcriptionKeys.save,
    mutationFn: saveTranscription,
    onSuccess(_data, variables) {
      void queryClient.invalidateQueries({
        queryKey: transcriptionKeys.list(variables.userId),
      });
    },
  });
}

/**
 * Mutation that deletes a saved transcription by id.
 * Invalidates all list queries in the feature namespace on success.
 */
export function useDeleteTranscription(
  userId: string | undefined,
): UseMutationResult<undefined, Error, string> {
  const queryClient = useQueryClient();
  return useMutation<undefined, Error, string>({
    mutationKey: transcriptionKeys.delete,
    mutationFn: async (id: string) => {
      await deleteTranscription(id);
      return undefined;
    },
    onSuccess() {
      if (userId !== undefined) {
        void queryClient.invalidateQueries({
          queryKey: transcriptionKeys.list(userId),
        });
      }
    },
  });
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Query that fetches the signed-in user's saved transcriptions, newest first.
 * Uses `skipToken` when `userId` is undefined (e.g. during auth loading).
 */
export function useTranscriptions(
  userId: string | undefined,
): UseQueryResult<TranscriptionRow[]> {
  return useQuery<TranscriptionRow[]>({
    queryKey: userId !== undefined ? transcriptionKeys.list(userId) : transcriptionKeys.root,
    queryFn: userId !== undefined ? () => listTranscriptions(userId) : skipToken,
  });
}
