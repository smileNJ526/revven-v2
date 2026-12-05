/**
 * @file Tests (share): React Query bindings + the affiliate first-touch hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`./api`) and the auth facade; the hooks and React
 * Query run for real.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createTestQueryClient, makeAuthState, makeUser } from "@tests/v2/utils";
import {
  shareKeys,
  useAffiliateReferrer,
  useSharedBook,
  useSharedPhoto,
  useSharedPrompt,
  useSharedVideo,
  useSharedVsl,
} from "@/v2/features/share/useShare";

const api = vi.hoisted(() => ({
  fetchAffiliateLink: vi.fn(),
  fetchSharedBook: vi.fn(),
  fetchSharedPhoto: vi.fn(),
  fetchSharedPrompt: vi.fn(),
  fetchSharedVideo: vi.fn(),
  fetchSharedVsl: vi.fn(),
}));
vi.mock("@/v2/features/share/api", () => api);

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

function wrapper(): (props: { children: ReactNode }) => ReactElement {
  const client = createTestQueryClient();
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.useAuth.mockReturnValue(makeAuthState({ user: null }));
  window.localStorage.clear();
});

describe("shareKeys", () => {
  it("builds stable, namespaced query keys", () => {
    expect(shareKeys.root).toEqual(["v2", "share"]);
    expect(shareKeys.prompt("a")).toEqual(["v2", "share", "prompt", "a"]);
    expect(shareKeys.book("a")).toEqual(["v2", "share", "book", "a"]);
    expect(shareKeys.photo("a")).toEqual(["v2", "share", "photo", "a"]);
    expect(shareKeys.video("a")).toEqual(["v2", "share", "video", "a"]);
    expect(shareKeys.vsl("a")).toEqual(["v2", "share", "vsl", "a"]);
    expect(shareKeys.affiliate("u")).toEqual(["v2", "share", "affiliate", "u"]);
  });
});

describe("resource hooks", () => {
  it("useSharedPrompt fetches when a slug is provided", async () => {
    api.fetchSharedPrompt.mockResolvedValue({ id: "p1" });
    const { result } = renderHook(() => useSharedPrompt("slug"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual({ id: "p1" });
    expect(api.fetchSharedPrompt).toHaveBeenCalledWith("slug");
  });

  it("useSharedPrompt stays idle without a slug", () => {
    const { result } = renderHook(() => useSharedPrompt(undefined), { wrapper: wrapper() });
    expect(result.current.fetchStatus).toBe("idle");
    expect(api.fetchSharedPrompt).not.toHaveBeenCalled();
  });

  it("useSharedBook/Photo/Video/Vsl each fetch with their slug", async () => {
    api.fetchSharedBook.mockResolvedValue({ id: "b" });
    api.fetchSharedPhoto.mockResolvedValue({ id: "ph" });
    api.fetchSharedVideo.mockResolvedValue({ id: "vi" });
    api.fetchSharedVsl.mockResolvedValue({ id: "vs" });

    const book = renderHook(() => useSharedBook("s"), { wrapper: wrapper() });
    const photo = renderHook(() => useSharedPhoto("s"), { wrapper: wrapper() });
    const video = renderHook(() => useSharedVideo("s"), { wrapper: wrapper() });
    const vsl = renderHook(() => useSharedVsl("s"), { wrapper: wrapper() });

    await waitFor(() => {
      expect(book.result.current.isSuccess).toBe(true);
      expect(photo.result.current.isSuccess).toBe(true);
      expect(video.result.current.isSuccess).toBe(true);
      expect(vsl.result.current.isSuccess).toBe(true);
    });
    expect(api.fetchSharedBook).toHaveBeenCalledWith("s");
    expect(api.fetchSharedPhoto).toHaveBeenCalledWith("s");
    expect(api.fetchSharedVideo).toHaveBeenCalledWith("s");
    expect(api.fetchSharedVsl).toHaveBeenCalledWith("s");
  });
});

describe("useAffiliateReferrer", () => {
  it("resolves the link and stores a first-touch referral", async () => {
    auth.useAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "viewer" }) }));
    api.fetchAffiliateLink.mockResolvedValue("https://aff/ref");
    const { result } = renderHook(() => useAffiliateReferrer("owner"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current).toBe("https://aff/ref");
    });
    expect(window.localStorage.getItem("referrer_affiliate_link")).toBe("https://aff/ref");
    expect(api.fetchAffiliateLink).toHaveBeenCalledWith("owner");
  });

  it("does not overwrite an existing first-touch referral", async () => {
    window.localStorage.setItem("referrer_affiliate_link", "https://first/touch");
    auth.useAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "viewer" }) }));
    api.fetchAffiliateLink.mockResolvedValue("https://aff/ref");
    const { result } = renderHook(() => useAffiliateReferrer("owner"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(result.current).toBe("https://aff/ref");
    });
    expect(window.localStorage.getItem("referrer_affiliate_link")).toBe("https://first/touch");
  });

  it("rejects an unsafe affiliate link and does not store it", async () => {
    auth.useAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "viewer" }) }));
    api.fetchAffiliateLink.mockResolvedValue("javascript:alert(1)");
    const { result } = renderHook(() => useAffiliateReferrer("owner"), { wrapper: wrapper() });
    await waitFor(() => {
      expect(api.fetchAffiliateLink).toHaveBeenCalledWith("owner");
    });
    expect(result.current).toBeNull();
    expect(window.localStorage.getItem("referrer_affiliate_link")).toBeNull();
  });

  it("skips the fetch when the viewer is the owner", () => {
    auth.useAuth.mockReturnValue(makeAuthState({ user: makeUser({ id: "owner" }) }));
    const { result } = renderHook(() => useAffiliateReferrer("owner"), { wrapper: wrapper() });
    expect(result.current).toBeNull();
    expect(api.fetchAffiliateLink).not.toHaveBeenCalled();
  });

  it("returns null when there is no owner id", () => {
    const { result } = renderHook(() => useAffiliateReferrer(null), { wrapper: wrapper() });
    expect(result.current).toBeNull();
    expect(api.fetchAffiliateLink).not.toHaveBeenCalled();
  });
});
