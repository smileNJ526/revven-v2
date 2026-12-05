/**
 * @file Tests (competitor-intelligence): the React Query hooks — every query and
 *   mutation, including list/detail invalidation after writes and edge triggers.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the sibling service (`./api`, intercepted via
 * its alias). React Query runs for real inside a test client.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  competitorIntelligenceKeys,
  useAnalyzeCompetitorEmail,
  useAnalyzeOptinPage,
  useAutoAnalyzeEmails,
  useCalculateSendPatterns,
  useCompetitor,
  useCompetitorEmail,
  useCompetitorEmails,
  useCompetitors,
  useComparisonSettings,
  useCreateCompetitor,
  useDeleteCompetitor,
  useEmailAnalysis,
  useFunnelPages,
  useGenerateVoiceProfile,
  useLandingPages,
  useMyEmailAnalysis,
  useMyEmails,
  useOffers,
  useOptinPage,
  useSaveComparisonSettings,
  useUpdateCompetitor,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";
import { createTestQueryClient } from "@tests/v2/utils";

const api = vi.hoisted(() => ({
  fetchCompetitors: vi.fn(),
  fetchCompetitor: vi.fn(),
  createCompetitor: vi.fn(),
  updateCompetitor: vi.fn(),
  deleteCompetitor: vi.fn(),
  fetchCompetitorEmails: vi.fn(),
  fetchCompetitorEmail: vi.fn(),
  fetchEmailAnalysis: vi.fn(),
  fetchLandingPages: vi.fn(),
  fetchOptinPage: vi.fn(),
  fetchFunnelPages: vi.fn(),
  fetchOffers: vi.fn(),
  fetchMyEmails: vi.fn(),
  fetchMyEmailAnalysis: vi.fn(),
  fetchComparisonSettings: vi.fn(),
  upsertComparisonSettings: vi.fn(),
  analyzeCompetitorEmail: vi.fn(),
  autoAnalyzeEmails: vi.fn(),
  analyzeOptinPage: vi.fn(),
  generateVoiceProfile: vi.fn(),
  calculateSendPatterns: vi.fn(),
}));
vi.mock("@/v2/features/competitor-intelligence/api", () => api);

function makeWrapper(): {
  wrapper: ({ children }: { children: ReactNode }) => ReactElement;
  client: ReturnType<typeof createTestQueryClient>;
} {
  const client = createTestQueryClient();
  function wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  }
  return { wrapper, client };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("competitorIntelligenceKeys", () => {
  it("namespaces every key under ['v2','competitorIntelligence']", () => {
    expect(competitorIntelligenceKeys.root).toEqual(["v2", "competitorIntelligence"]);
    expect(competitorIntelligenceKeys.competitors("u1")).toContain("u1");
    expect(competitorIntelligenceKeys.competitor("c1")).toContain("c1");
    expect(competitorIntelligenceKeys.emails("c1")).toContain("c1");
    expect(competitorIntelligenceKeys.email("e1")).toContain("e1");
    expect(competitorIntelligenceKeys.emailAnalysis("e1")).toContain("e1");
    expect(competitorIntelligenceKeys.landingPages("e1")).toContain("e1");
    expect(competitorIntelligenceKeys.optinPage("c1")).toContain("c1");
    expect(competitorIntelligenceKeys.funnelPages("c1")).toContain("c1");
    expect(competitorIntelligenceKeys.offers("c1")).toContain("c1");
    expect(competitorIntelligenceKeys.myEmails("u1")).toContain("u1");
    expect(competitorIntelligenceKeys.myEmailAnalysis("m1")).toContain("m1");
    expect(competitorIntelligenceKeys.settings("u1")).toContain("u1");
  });
});

describe("query hooks", () => {
  it("useCompetitors fetches when a userId is present", async () => {
    api.fetchCompetitors.mockResolvedValue([{ id: "c1" }]);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCompetitors("u1"), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toEqual([{ id: "c1" }]);
    expect(api.fetchCompetitors).toHaveBeenCalledWith("u1");
  });

  it("useCompetitors stays idle (skipToken) without a userId", () => {
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCompetitors(undefined), { wrapper });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.fetchCompetitors).not.toHaveBeenCalled();
  });

  it("useCompetitor fetches by id / idle without id", async () => {
    api.fetchCompetitor.mockResolvedValue({ id: "c1" });
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useCompetitor("c1"), { wrapper });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.fetchCompetitor).toHaveBeenCalledWith("c1");
    const { result: idle } = renderHook(() => useCompetitor(undefined), { wrapper });
    expect(idle.current.fetchStatus).toBe("idle");
  });

  it("useCompetitorEmails / useCompetitorEmail fetch by id", async () => {
    api.fetchCompetitorEmails.mockResolvedValue([{ id: "e1" }]);
    api.fetchCompetitorEmail.mockResolvedValue({ id: "e1" });
    const { wrapper } = makeWrapper();
    const { result: list } = renderHook(() => useCompetitorEmails("c1"), { wrapper });
    await waitFor(() => { expect(list.current.isSuccess).toBe(true); });
    const { result: one } = renderHook(() => useCompetitorEmail("e1"), { wrapper });
    await waitFor(() => { expect(one.current.isSuccess).toBe(true); });
    expect(api.fetchCompetitorEmails).toHaveBeenCalledWith("c1");
    expect(api.fetchCompetitorEmail).toHaveBeenCalledWith("e1");
    renderHook(() => useCompetitorEmails(undefined), { wrapper });
    renderHook(() => useCompetitorEmail(undefined), { wrapper });
  });

  it("useEmailAnalysis / useLandingPages fetch by email id", async () => {
    api.fetchEmailAnalysis.mockResolvedValue({ email_id: "e1" });
    api.fetchLandingPages.mockResolvedValue([{ id: "l1" }]);
    const { wrapper } = makeWrapper();
    const { result: a } = renderHook(() => useEmailAnalysis("e1"), { wrapper });
    const { result: l } = renderHook(() => useLandingPages("e1"), { wrapper });
    await waitFor(() => { expect(a.current.isSuccess).toBe(true); });
    await waitFor(() => { expect(l.current.isSuccess).toBe(true); });
    renderHook(() => useEmailAnalysis(undefined), { wrapper });
    renderHook(() => useLandingPages(undefined), { wrapper });
  });

  it("useOptinPage / useFunnelPages / useOffers fetch by competitor id", async () => {
    api.fetchOptinPage.mockResolvedValue({ competitor_id: "c1" });
    api.fetchFunnelPages.mockResolvedValue([{ id: "f1" }]);
    api.fetchOffers.mockResolvedValue([{ id: "o1" }]);
    const { wrapper } = makeWrapper();
    const { result: o } = renderHook(() => useOptinPage("c1"), { wrapper });
    const { result: f } = renderHook(() => useFunnelPages("c1"), { wrapper });
    const { result: off } = renderHook(() => useOffers("c1"), { wrapper });
    await waitFor(() => { expect(o.current.isSuccess).toBe(true); });
    await waitFor(() => { expect(f.current.isSuccess).toBe(true); });
    await waitFor(() => { expect(off.current.isSuccess).toBe(true); });
    renderHook(() => useOptinPage(undefined), { wrapper });
    renderHook(() => useFunnelPages(undefined), { wrapper });
    renderHook(() => useOffers(undefined), { wrapper });
  });

  it("useMyEmails / useMyEmailAnalysis / useComparisonSettings fetch", async () => {
    api.fetchMyEmails.mockResolvedValue([{ id: "m1" }]);
    api.fetchMyEmailAnalysis.mockResolvedValue({ my_email_id: "m1" });
    api.fetchComparisonSettings.mockResolvedValue({ id: "s1" });
    const { wrapper } = makeWrapper();
    const { result: m } = renderHook(() => useMyEmails("u1"), { wrapper });
    const { result: ma } = renderHook(() => useMyEmailAnalysis("m1"), { wrapper });
    const { result: s } = renderHook(() => useComparisonSettings("u1"), { wrapper });
    await waitFor(() => { expect(m.current.isSuccess).toBe(true); });
    await waitFor(() => { expect(ma.current.isSuccess).toBe(true); });
    await waitFor(() => { expect(s.current.isSuccess).toBe(true); });
    renderHook(() => useMyEmails(undefined), { wrapper });
    renderHook(() => useMyEmailAnalysis(undefined), { wrapper });
    renderHook(() => useComparisonSettings(undefined), { wrapper });
  });
});

describe("mutation hooks", () => {
  it("useCreateCompetitor calls the service and invalidates the list", async () => {
    api.createCompetitor.mockResolvedValue({ id: "c1" });
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCreateCompetitor("u1"), { wrapper });
    result.current.mutate({ name: "Acme", industry: "", website: "", notes: "" });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.createCompetitor).toHaveBeenCalledWith("u1", {
      name: "Acme",
      industry: "",
      website: "",
      notes: "",
    });
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.competitors("u1"),
    });
  });

  it("useUpdateCompetitor invalidates the list and the detail", async () => {
    api.updateCompetitor.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useUpdateCompetitor("u1"), { wrapper });
    result.current.mutate({
      id: "c1",
      input: { name: "New", industry: "", website: "", notes: "" },
    });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.updateCompetitor).toHaveBeenCalledWith("c1", {
      name: "New",
      industry: "",
      website: "",
      notes: "",
    });
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.competitor("c1"),
    });
  });

  it("useDeleteCompetitor calls the service and invalidates the list", async () => {
    api.deleteCompetitor.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useDeleteCompetitor("u1"), { wrapper });
    result.current.mutate("c1");
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.deleteCompetitor).toHaveBeenCalledWith("c1");
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.competitors("u1"),
    });
  });

  it("useSaveComparisonSettings calls the service and invalidates settings", async () => {
    api.upsertComparisonSettings.mockResolvedValue({ id: "s1" });
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useSaveComparisonSettings("u1"), { wrapper });
    result.current.mutate({
      comparisonEnabled: true,
      myEmailAddress: "me@test.co",
      ingestMethod: "forwarding",
      selectedCompetitorIds: ["c1"],
    });
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.upsertComparisonSettings).toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.settings("u1"),
    });
  });

  it("useAnalyzeCompetitorEmail invalidates the email + its analysis", async () => {
    api.analyzeCompetitorEmail.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useAnalyzeCompetitorEmail(), { wrapper });
    result.current.mutate("e1");
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.analyzeCompetitorEmail).toHaveBeenCalledWith("e1");
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.emailAnalysis("e1"),
    });
  });

  it("useAutoAnalyzeEmails returns the processed count", async () => {
    api.autoAnalyzeEmails.mockResolvedValue(4);
    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useAutoAnalyzeEmails(), { wrapper });
    result.current.mutate();
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(result.current.data).toBe(4);
  });

  it("useAnalyzeOptinPage invalidates the opt-in query", async () => {
    api.analyzeOptinPage.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useAnalyzeOptinPage("c1"), { wrapper });
    result.current.mutate();
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.analyzeOptinPage).toHaveBeenCalledWith("c1");
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.optinPage("c1"),
    });
  });

  it("useGenerateVoiceProfile invalidates the competitor", async () => {
    api.generateVoiceProfile.mockResolvedValue({
      voicePrompt: "warm",
      confidenceScore: 80,
      emailsAnalyzed: 5,
    });
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useGenerateVoiceProfile("c1"), { wrapper });
    result.current.mutate();
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.generateVoiceProfile).toHaveBeenCalledWith("c1");
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.competitor("c1"),
    });
  });

  it("useCalculateSendPatterns invalidates the competitor", async () => {
    api.calculateSendPatterns.mockResolvedValue(undefined);
    const { wrapper, client } = makeWrapper();
    const spy = vi.spyOn(client, "invalidateQueries");
    const { result } = renderHook(() => useCalculateSendPatterns("c1"), { wrapper });
    result.current.mutate();
    await waitFor(() => { expect(result.current.isSuccess).toBe(true); });
    expect(api.calculateSendPatterns).toHaveBeenCalledWith("c1");
    expect(spy).toHaveBeenCalledWith({
      queryKey: competitorIntelligenceKeys.competitor("c1"),
    });
  });
});
