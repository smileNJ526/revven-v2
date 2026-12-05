/**
 * @file Lead Magnet Generator React Query bindings + streaming ideation hooks.
 * @layer feature:lead-magnet-generator (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads (recent projects, one project) are queries; writes (save, delete) and
 * side effects (content+cover generation, funnel generation) are mutations.
 * The two ideation steps stream from `lead-magnet-chat`, so they are bespoke
 * hooks (like the ebook's chapter streamer) that own an AbortController and
 * live-parsed partial state rather than React Query. Keys stay under the shared
 * ["v2", ...] namespace.
 */
import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/v2/api/errors";
import {
  deleteProject,
  generateContent,
  generateFunnel,
  generateImage,
  getProject,
  listProjects,
  saveProject,
  streamRecommendations,
  streamTitles,
  type BusinessInfo,
  type GenerateFunnelInput,
  type LeadMagnetProject,
  type LeadMagnetProjectInput,
  type LeadMagnetSummary,
  type RecommendationsResult,
  type StructuredLeadMagnetContent,
} from "./api";
import type { IndustryTemplate } from "./industryTemplates";

/** Namespaced React Query keys for the lead-magnet-generator feature. */
export const leadMagnetKeys = {
  /** Root key for every lead-magnet entry. */
  root: ["v2", "leadMagnet"] as const,
  /** Query key for the recent-projects list. */
  projects: ["v2", "leadMagnet", "projects"] as const,
  /** Query key for a single project by id. */
  project: (id: string) => ["v2", "leadMagnet", "project", id] as const,
};

/** Query for the current user's lead-magnet projects, newest first. */
export function useRecentProjects(): UseQueryResult<readonly LeadMagnetSummary[]> {
  return useQuery<readonly LeadMagnetSummary[]>({
    queryKey: leadMagnetKeys.projects,
    queryFn: listProjects,
  });
}

/** Query for a single project by id; idle until an id is provided. */
export function useLeadMagnetProject(id: string | null): UseQueryResult<LeadMagnetProject> {
  return useQuery<LeadMagnetProject>({
    queryKey: leadMagnetKeys.project(id ?? "none"),
    queryFn: id === null ? skipToken : () => getProject(id),
  });
}

/** Mutation that saves a project (create or update), then refreshes the list. */
export function useSaveProject(): UseMutationResult<
  LeadMagnetProject,
  Error,
  { id: string | null; input: LeadMagnetProjectInput }
> {
  const queryClient = useQueryClient();
  return useMutation<
    LeadMagnetProject,
    Error,
    { id: string | null; input: LeadMagnetProjectInput }
  >({
    mutationKey: ["v2", "leadMagnet", "saveProject"],
    mutationFn: ({ id, input }) => saveProject(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: leadMagnetKeys.projects });
    },
  });
}

/** Mutation that deletes a project by id, then refreshes the list. */
export function useDeleteProject(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "leadMagnet", "deleteProject"],
    mutationFn: deleteProject,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: leadMagnetKeys.projects });
    },
  });
}

/** The combined result of generating content and a cover image in parallel. */
export interface GeneratedLeadMagnet {
  readonly content: StructuredLeadMagnetContent;
  readonly coverImage: string;
}

/** Arguments for the combined content + cover generation. */
export interface GenerateLeadMagnetInput {
  readonly title: string;
  readonly businessInfo: BusinessInfo;
  readonly templateId: string | null;
}

/**
 * Mutation that generates the structured content and cover image in parallel.
 * Content failure rejects the mutation; the cover is best-effort (empty string
 * on failure) so the flow still completes with a fallback gradient cover.
 */
export function useGenerateLeadMagnet(): UseMutationResult<
  GeneratedLeadMagnet,
  Error,
  GenerateLeadMagnetInput
> {
  return useMutation<GeneratedLeadMagnet, Error, GenerateLeadMagnetInput>({
    mutationKey: ["v2", "leadMagnet", "generate"],
    mutationFn: async (input) => {
      const [content, coverImage] = await Promise.all([
        generateContent({
          title: input.title,
          businessInfo: input.businessInfo,
          templateId: input.templateId,
        }),
        generateImage({
          title: input.title,
          industry: input.businessInfo.industry,
          targetLanguage: input.businessInfo.targetLanguage,
        }),
      ]);
      return { content, coverImage };
    },
  });
}

/** Mutation that generates the optional matching landing page (funnel). */
export function useGenerateFunnel(): UseMutationResult<string, Error, GenerateFunnelInput> {
  return useMutation<string, Error, GenerateFunnelInput>({
    mutationKey: ["v2", "leadMagnet", "generateFunnel"],
    mutationFn: generateFunnel,
  });
}

// ---------------------------------------------------------------------------
// Streaming ideation hooks (concept recommendations + title options)
// ---------------------------------------------------------------------------

/** Reactive state + controls for the streaming concept-recommendation step. */
export interface ConceptStreamState {
  /** The live-parsed recommendations (intro + ideas). */
  readonly result: RecommendationsResult;
  /** True while the stream is in flight. */
  readonly isStreaming: boolean;
  /** The last error, or null. */
  readonly error: ApiError | null;
  /** Starts (or restarts) streaming for the given business info + template. */
  readonly start: (businessInfo: BusinessInfo, template: IndustryTemplate | null) => void;
}

const EMPTY_RECOMMENDATIONS: RecommendationsResult = { intro: "", ideas: [] };

/** Drives the streaming concept-recommendation step with cancel-on-unmount. */
export function useConceptStream(): ConceptStreamState {
  const [result, setResult] = useState<RecommendationsResult>(EMPTY_RECOMMENDATIONS);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const start = useCallback(
    (businessInfo: BusinessInfo, template: IndustryTemplate | null) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setResult(EMPTY_RECOMMENDATIONS);
      setError(null);
      setIsStreaming(true);
      void (async () => {
        try {
          const final = await streamRecommendations(
            businessInfo,
            template,
            (partial) => {
              setResult(partial);
            },
            controller.signal,
          );
          if (!controller.signal.aborted) {
            setResult(final);
          }
        } catch (caught) {
          if (!controller.signal.aborted) {
            setError(caught instanceof ApiError ? caught : new ApiError("Failed to generate recommendations."));
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsStreaming(false);
          }
        }
      })();
    },
    [],
  );

  return { result, isStreaming, error, start };
}

/** Reactive state + controls for the streaming title-options step. */
export interface TitleStreamState {
  /** The live-parsed title options. */
  readonly titles: readonly string[];
  /** True while the stream is in flight. */
  readonly isStreaming: boolean;
  /** The last error, or null. */
  readonly error: ApiError | null;
  /** Starts (or restarts) streaming titles for the chosen concept. */
  readonly start: (recommendation: string) => void;
}

/** Drives the streaming title-generation step with cancel-on-unmount. */
export function useTitleStream(): TitleStreamState {
  const [titles, setTitles] = useState<readonly string[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const start = useCallback((recommendation: string) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setTitles([]);
    setError(null);
    setIsStreaming(true);
    void (async () => {
      try {
        const final = await streamTitles(
          recommendation,
          (partial) => {
            setTitles(partial);
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setTitles(final);
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof ApiError ? caught : new ApiError("Failed to generate titles."));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsStreaming(false);
        }
      }
    })();
  }, []);

  return { titles, isStreaming, error, start };
}
