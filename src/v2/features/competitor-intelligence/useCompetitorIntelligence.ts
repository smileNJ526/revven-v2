/**
 * @file Competitor Intelligence React Query bindings.
 * @layer feature:competitor-intelligence (hooks)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Reads are queries; user-triggered side effects (add/edit/delete, settings
 * save, and the edge-function triggers) are mutations that invalidate the
 * queries they affect. Conditional queries use `skipToken` (never `enabled` +
 * `id!`). Keys stay under the shared ["v2","competitorIntelligence",...]
 * namespace for cache isolation from v1.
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
  analyzeCompetitorEmail,
  analyzeOptinPage,
  autoAnalyzeEmails,
  calculateSendPatterns,
  createCompetitor,
  deleteCompetitor,
  fetchCompetitor,
  fetchCompetitorEmail,
  fetchCompetitorEmails,
  fetchCompetitors,
  fetchComparisonSettings,
  fetchEmailAnalysis,
  fetchFunnelPages,
  fetchLandingPages,
  fetchMyEmailAnalysis,
  fetchMyEmails,
  fetchOffers,
  fetchOptinPage,
  generateVoiceProfile,
  updateCompetitor,
  upsertComparisonSettings,
  type Competitor,
  type CompetitorEmail,
  type CompetitorInput,
  type ComparisonSettings,
  type ComparisonSettingsInput,
  type EmailAnalysis,
  type FunnelPage,
  type LandingPageAnalysis,
  type MyEmail,
  type MyEmailAnalysis,
  type Offer,
  type OptinPageAnalysis,
  type VoiceProfileResult,
} from "./api";

/** Namespaced React Query keys for the competitor-intelligence feature. */
export const competitorIntelligenceKeys = {
  /** Root key for every CI entry. */
  root: ["v2", "competitorIntelligence"] as const,
  /** The user's competitor list. */
  competitors: (userId: string) =>
    ["v2", "competitorIntelligence", "competitors", userId] as const,
  /** A single competitor by id. */
  competitor: (id: string) => ["v2", "competitorIntelligence", "competitor", id] as const,
  /** A competitor's emails. */
  emails: (competitorId: string) =>
    ["v2", "competitorIntelligence", "emails", competitorId] as const,
  /** A single email by id. */
  email: (id: string) => ["v2", "competitorIntelligence", "email", id] as const,
  /** The analysis for a single email. */
  emailAnalysis: (emailId: string) =>
    ["v2", "competitorIntelligence", "emailAnalysis", emailId] as const,
  /** Landing pages mapped from an email. */
  landingPages: (emailId: string) =>
    ["v2", "competitorIntelligence", "landingPages", emailId] as const,
  /** A competitor's opt-in page analysis. */
  optinPage: (competitorId: string) =>
    ["v2", "competitorIntelligence", "optinPage", competitorId] as const,
  /** A competitor's funnel pages. */
  funnelPages: (competitorId: string) =>
    ["v2", "competitorIntelligence", "funnelPages", competitorId] as const,
  /** A competitor's tracked offers. */
  offers: (competitorId: string) =>
    ["v2", "competitorIntelligence", "offers", competitorId] as const,
  /** The user's own emails. */
  myEmails: (userId: string) => ["v2", "competitorIntelligence", "myEmails", userId] as const,
  /** The analysis for one of the user's own emails. */
  myEmailAnalysis: (myEmailId: string) =>
    ["v2", "competitorIntelligence", "myEmailAnalysis", myEmailId] as const,
  /** The user's comparison settings. */
  settings: (userId: string) => ["v2", "competitorIntelligence", "settings", userId] as const,
};

/** Query for the signed-in user's tracked competitors. */
export function useCompetitors(
  userId: string | undefined,
): UseQueryResult<readonly Competitor[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.competitors(userId ?? "anonymous"),
    queryFn: userId ? () => fetchCompetitors(userId) : skipToken,
  });
}

/** Query for a single competitor by id. */
export function useCompetitor(
  id: string | undefined,
): UseQueryResult<Competitor | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.competitor(id ?? "none"),
    queryFn: id ? () => fetchCompetitor(id) : skipToken,
  });
}

/** Query for a competitor's emails. */
export function useCompetitorEmails(
  competitorId: string | undefined,
): UseQueryResult<readonly CompetitorEmail[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.emails(competitorId ?? "none"),
    queryFn: competitorId ? () => fetchCompetitorEmails(competitorId) : skipToken,
  });
}

/** Query for a single competitor email by id. */
export function useCompetitorEmail(
  id: string | undefined,
): UseQueryResult<CompetitorEmail | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.email(id ?? "none"),
    queryFn: id ? () => fetchCompetitorEmail(id) : skipToken,
  });
}

/** Query for the AI analysis of one email. */
export function useEmailAnalysis(
  emailId: string | undefined,
): UseQueryResult<EmailAnalysis | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.emailAnalysis(emailId ?? "none"),
    queryFn: emailId ? () => fetchEmailAnalysis(emailId) : skipToken,
  });
}

/** Query for landing pages mapped from one email. */
export function useLandingPages(
  emailId: string | undefined,
): UseQueryResult<readonly LandingPageAnalysis[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.landingPages(emailId ?? "none"),
    queryFn: emailId ? () => fetchLandingPages(emailId) : skipToken,
  });
}

/** Query for a competitor's opt-in page analysis. */
export function useOptinPage(
  competitorId: string | undefined,
): UseQueryResult<OptinPageAnalysis | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.optinPage(competitorId ?? "none"),
    queryFn: competitorId ? () => fetchOptinPage(competitorId) : skipToken,
  });
}

/** Query for a competitor's funnel pages. */
export function useFunnelPages(
  competitorId: string | undefined,
): UseQueryResult<readonly FunnelPage[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.funnelPages(competitorId ?? "none"),
    queryFn: competitorId ? () => fetchFunnelPages(competitorId) : skipToken,
  });
}

/** Query for a competitor's tracked offers. */
export function useOffers(
  competitorId: string | undefined,
): UseQueryResult<readonly Offer[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.offers(competitorId ?? "none"),
    queryFn: competitorId ? () => fetchOffers(competitorId) : skipToken,
  });
}

/** Query for the signed-in user's own emails. */
export function useMyEmails(
  userId: string | undefined,
): UseQueryResult<readonly MyEmail[]> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.myEmails(userId ?? "anonymous"),
    queryFn: userId ? () => fetchMyEmails(userId) : skipToken,
  });
}

/** Query for the AI analysis of one of the user's own emails. */
export function useMyEmailAnalysis(
  myEmailId: string | undefined,
): UseQueryResult<MyEmailAnalysis | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.myEmailAnalysis(myEmailId ?? "none"),
    queryFn: myEmailId ? () => fetchMyEmailAnalysis(myEmailId) : skipToken,
  });
}

/** Query for the user's comparison settings. */
export function useComparisonSettings(
  userId: string | undefined,
): UseQueryResult<ComparisonSettings | null> {
  return useQuery({
    queryKey: competitorIntelligenceKeys.settings(userId ?? "anonymous"),
    queryFn: userId ? () => fetchComparisonSettings(userId) : skipToken,
  });
}

/** Mutation that creates a competitor, then refreshes the competitor list. */
export function useCreateCompetitor(
  userId: string | undefined,
): UseMutationResult<Competitor, Error, CompetitorInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "createCompetitor"],
    mutationFn: (input: CompetitorInput) => createCompetitor(userId ?? "", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitors(userId ?? "anonymous"),
      });
    },
  });
}

/** Argument for updating a competitor. */
export interface UpdateCompetitorArgs {
  /** Competitor id. */
  readonly id: string;
  /** New field values. */
  readonly input: CompetitorInput;
}

/** Mutation that edits a competitor, then refreshes list + detail. */
export function useUpdateCompetitor(
  userId: string | undefined,
): UseMutationResult<void, Error, UpdateCompetitorArgs> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "updateCompetitor"],
    mutationFn: (args: UpdateCompetitorArgs) => updateCompetitor(args.id, args.input),
    onSuccess: (_result, args) => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitors(userId ?? "anonymous"),
      });
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitor(args.id),
      });
    },
  });
}

/** Mutation that deletes a competitor, then refreshes the competitor list. */
export function useDeleteCompetitor(
  userId: string | undefined,
): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "deleteCompetitor"],
    mutationFn: deleteCompetitor,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitors(userId ?? "anonymous"),
      });
    },
  });
}

/** Mutation that saves the user's comparison settings. */
export function useSaveComparisonSettings(
  userId: string | undefined,
): UseMutationResult<ComparisonSettings, Error, ComparisonSettingsInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "saveSettings"],
    mutationFn: (input: ComparisonSettingsInput) =>
      upsertComparisonSettings(userId ?? "", input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.settings(userId ?? "anonymous"),
      });
    },
  });
}

/** Mutation that triggers analysis of one email, then refreshes it. */
export function useAnalyzeCompetitorEmail(): UseMutationResult<void, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "analyzeEmail"],
    mutationFn: analyzeCompetitorEmail,
    onSuccess: (_result, emailId) => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.email(emailId),
      });
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.emailAnalysis(emailId),
      });
    },
  });
}

/** Mutation that triggers the batch auto-analysis pass. */
export function useAutoAnalyzeEmails(): UseMutationResult<number, Error, void> {
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "autoAnalyze"],
    mutationFn: () => autoAnalyzeEmails(),
  });
}

/** Mutation that triggers opt-in analysis, then refreshes it. */
export function useAnalyzeOptinPage(
  competitorId: string | undefined,
): UseMutationResult<void, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "analyzeOptin"],
    mutationFn: () => analyzeOptinPage(competitorId ?? ""),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.optinPage(competitorId ?? "none"),
      });
    },
  });
}

/** Mutation that generates a voice profile, then refreshes the competitor. */
export function useGenerateVoiceProfile(
  competitorId: string | undefined,
): UseMutationResult<VoiceProfileResult, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "voiceProfile"],
    mutationFn: () => generateVoiceProfile(competitorId ?? ""),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitor(competitorId ?? "none"),
      });
    },
  });
}

/** Mutation that recalculates send patterns, then refreshes the competitor. */
export function useCalculateSendPatterns(
  competitorId: string | undefined,
): UseMutationResult<void, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["v2", "competitorIntelligence", "sendPatterns"],
    mutationFn: () => calculateSendPatterns(competitorId ?? ""),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: competitorIntelligenceKeys.competitor(competitorId ?? "none"),
      });
    },
  });
}
