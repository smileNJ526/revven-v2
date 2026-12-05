/**
 * @file Coloring Book Generator React Query bindings.
 * @layer feature:coloring-book-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Generation, conversion, export, and persistence are user-triggered side
 * effects (mutations); loading a saved project and listing LoRAs are queries.
 * Every key stays under the shared ["v2", ...] namespace for devtools parity.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import {
  convertImageToColoringPage,
  createColoringBookProject,
  exportColoringBookPdf,
  fetchColoringBookProject,
  generateColoringBookCover,
  generateColoringPage,
  listCompletedLoras,
  updateColoringBookProject,
  type ConvertedColoringPage,
  type ConvertImageInput,
  type CoverInput,
  type CreateProjectInput,
  type GenerateColoringPageInput,
  type GeneratedColoringPage,
  type UpdateProjectPatch,
} from "./api";
import type { ColoringBookProject, ExportProject, TrainedLora } from "./types";

/** Namespaced React Query keys for the coloring-book-generator feature. */
export const coloringBookKeys = {
  /** Root key for every coloring-book entry. */
  root: ["v2", "coloringBook"] as const,
  /** Query key for a single saved project. */
  project: (id: string) => ["v2", "coloringBook", "project", id] as const,
  /** Query key for a user's completed LoRAs. */
  loras: (userId: string) => ["v2", "coloringBook", "loras", userId] as const,
};

/** Loads a saved project by id; idle (via `skipToken`) while `id` is undefined. */
export function useColoringBookProject(
  id: string | undefined,
): UseQueryResult<ColoringBookProject> {
  return useQuery({
    queryKey: coloringBookKeys.project(id ?? "none"),
    queryFn: id !== undefined && id !== "" ? () => fetchColoringBookProject(id) : skipToken,
  });
}

/** Lists completed LoRAs; idle while `userId` is undefined (not signed in). */
export function useCompletedLoras(
  userId: string | undefined,
): UseQueryResult<readonly TrainedLora[]> {
  return useQuery({
    queryKey: coloringBookKeys.loras(userId ?? "anonymous"),
    queryFn: userId !== undefined && userId !== "" ? () => listCompletedLoras() : skipToken,
  });
}

/** Mutation: generate one interior coloring page. */
export function useGenerateColoringPage(): UseMutationResult<
  GeneratedColoringPage,
  Error,
  GenerateColoringPageInput
> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "generatePage"],
    mutationFn: generateColoringPage,
  });
}

/** Mutation: convert an uploaded photo into a coloring page. */
export function useConvertImageToColoringPage(): UseMutationResult<
  ConvertedColoringPage,
  Error,
  ConvertImageInput
> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "convertImage"],
    mutationFn: convertImageToColoringPage,
  });
}

/** Mutation: generate the book cover. */
export function useGenerateColoringBookCover(): UseMutationResult<string, Error, CoverInput> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "generateCover"],
    mutationFn: generateColoringBookCover,
  });
}

/** Mutation: export the compressed project to a PDF blob. */
export function useExportColoringBookPdf(): UseMutationResult<Blob, Error, ExportProject> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "export"],
    mutationFn: exportColoringBookPdf,
  });
}

/** Mutation: create a project row, returning its new id. */
export function useCreateColoringBookProject(): UseMutationResult<
  string,
  Error,
  { input: CreateProjectInput; userId: string }
> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "create"],
    mutationFn: (args) => createColoringBookProject(args.input, args.userId),
  });
}

/** Mutation: apply a partial update to a saved project. */
export function useUpdateColoringBookProject(): UseMutationResult<
  void,
  Error,
  { id: string; patch: UpdateProjectPatch }
> {
  return useMutation({
    mutationKey: ["v2", "coloringBook", "update"],
    mutationFn: (args) => updateColoringBookProject(args.id, args.patch),
  });
}
