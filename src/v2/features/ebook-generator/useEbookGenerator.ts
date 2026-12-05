/**
 * @file Ebook Generator React Query bindings: generation mutations plus project
 *   load/list/save/delete and the export/translate/share/upload side effects.
 * @layer feature:ebook-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation and persistence side effects are mutations; project load, recent
 * list, and knowledge bases are queries. Conditional queries use `skipToken`
 * (never `enabled` + `id!`). Keys stay under the shared ["v2","ebook",...]
 * namespace for cache isolation from v1. Streaming lives in the sibling
 * useChapterStreaming hook; debounced auto-save in useEbookAutoSave.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  deleteProject,
  exportEbook,
  generateCover,
  generateTableOfContents,
  generateTitles,
  listKnowledgeBases,
  listRecentProjects,
  loadProject,
  publishShareLink,
  saveProject,
  translateEbook,
  uploadChapterImage,
  type EbookDraft,
  type EbookSummary,
  type KnowledgeBaseOption,
  type TitleSuggestion,
  type TocEntry,
  type TranslationResult,
} from "./api";
import type { ExportFormat } from "./constants";

/** Namespaced React Query keys for the ebook-generator feature. */
export const ebookKeys = {
  /** Root key for every ebook-generator entry. */
  root: ["v2", "ebook"] as const,
  /** Query key for a single project by id. */
  project: (id: string) => ["v2", "ebook", "project", id] as const,
  /** Query key for a user's recent-projects list. */
  recent: (userId: string) => ["v2", "ebook", "recent", userId] as const,
  /** Query key for a user's knowledge bases. */
  knowledgeBases: (userId: string) => ["v2", "ebook", "kb", userId] as const,
};

/** Mutation that generates title suggestions from the brief. */
export function useGenerateTitles(): UseMutationResult<
  readonly TitleSuggestion[],
  Error,
  { topic: string; targetAudience: string; tone: string; language: string }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "generateTitles"],
    mutationFn: generateTitles,
  });
}

/** Mutation that generates a book-cover image URL. */
export function useGenerateCover(): UseMutationResult<
  string,
  Error,
  { title: string; author: string; genre?: string; style?: string; additionalDetails?: string }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "generateCover"],
    mutationFn: generateCover,
  });
}

/** Mutation that generates a table of contents. */
export function useGenerateToc(): UseMutationResult<
  readonly TocEntry[],
  Error,
  {
    title: string;
    topic: string;
    targetAudience: string;
    tone: string;
    numChapters: number;
    language: string;
  }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "generateToc"],
    mutationFn: generateTableOfContents,
  });
}

/**
 * Query for a single saved project.
 *
 * @param id - The project id; while `undefined`, the query stays idle.
 */
export function useEbookProject(id: string | undefined): UseQueryResult<EbookDraft> {
  return useQuery({
    queryKey: ebookKeys.project(id ?? "none"),
    queryFn: id ? () => loadProject(id) : skipToken,
  });
}

/**
 * Query for the signed-in user's recent projects.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle.
 */
export function useRecentProjects(
  userId: string | undefined,
): UseQueryResult<readonly EbookSummary[]> {
  return useQuery({
    queryKey: ebookKeys.recent(userId ?? "anonymous"),
    queryFn: userId ? () => listRecentProjects(userId) : skipToken,
  });
}

/**
 * Query for the signed-in user's knowledge bases.
 *
 * @param userId - Pass `user?.id`; while `undefined`, the query stays idle.
 */
export function useKnowledgeBases(
  userId: string | undefined,
): UseQueryResult<readonly KnowledgeBaseOption[]> {
  return useQuery({
    queryKey: ebookKeys.knowledgeBases(userId ?? "anonymous"),
    queryFn: userId ? () => listKnowledgeBases(userId) : skipToken,
  });
}

/** Mutation that inserts/updates a project, returning its id. */
export function useSaveProject(
  userId: string | undefined,
): UseMutationResult<string, Error, EbookDraft> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "ebook", "save"],
    mutationFn: (draft: EbookDraft) => saveProject(draft, userId ?? ""),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ebookKeys.recent(userId ?? "anonymous") });
    },
  });
}

/** Mutation that deletes a project, then refreshes the recent list. */
export function useDeleteProject(
  userId: string | undefined,
): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "ebook", "delete"],
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ebookKeys.recent(userId ?? "anonymous") });
    },
  });
}

/** Mutation that exports a saved book to a downloadable blob. */
export function useExportEbook(): UseMutationResult<
  Blob,
  Error,
  { bookId: string; format: ExportFormat }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "export"],
    mutationFn: exportEbook,
  });
}

/** Mutation that translates a saved book into another language. */
export function useTranslateEbook(): UseMutationResult<
  TranslationResult,
  Error,
  { bookId: string; targetLanguage: string }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "translate"],
    mutationFn: translateEbook,
  });
}

/** Mutation that publishes a public share slug for a saved book. */
export function usePublishShareLink(): UseMutationResult<
  string,
  Error,
  { bookId: string; slug: string }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "publishShare"],
    mutationFn: publishShareLink,
  });
}

/** Mutation that uploads an in-chapter image and returns its public URL. */
export function useUploadChapterImage(): UseMutationResult<
  string,
  Error,
  { file: File; userId: string }
> {
  return useMutation({
    mutationKey: ["v2", "ebook", "uploadImage"],
    mutationFn: uploadChapterImage,
  });
}
