/**
 * @file Tests (morph-me): the React Query hooks — styles query + morph mutation.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the sibling service (`@/v2/features/morph-me/api`); React Query runs for
 * real inside the test QueryClient.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MorphInput, MorphResult, MorphStyle } from "@/v2/features/morph-me/api";
import {
  morphMeKeys,
  useMorphImage,
  useMorphStyles,
} from "@/v2/features/morph-me/useMorphMe";
import { createTestQueryClient } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  fetchMorphStyles: vi.fn<() => Promise<MorphStyle[]>>(),
  morphImage: vi.fn<(input: MorphInput) => Promise<MorphResult>>(),
}));

vi.mock("@/v2/features/morph-me/api", () => ({
  fetchMorphStyles: mocks.fetchMorphStyles,
  morphImage: mocks.morphImage,
}));

function wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = createTestQueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("morphMeKeys", () => {
  it("namespaces every key under v2/morphMe", () => {
    expect(morphMeKeys.root).toEqual(["v2", "morphMe"]);
    expect(morphMeKeys.styles).toEqual(["v2", "morphMe", "styles"]);
    expect(morphMeKeys.morph).toEqual(["v2", "morphMe", "morph"]);
  });
});

describe("useMorphStyles", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the fetched styles", async () => {
    const styles: MorphStyle[] = [
      { id: "s1", name: "Anime", thumbnail: "https://cdn/a.png", prompt: "anime" },
    ];
    mocks.fetchMorphStyles.mockResolvedValue(styles);

    const { result } = renderHook(() => useMorphStyles(), { wrapper });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(styles);
  });
});

describe("useMorphImage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("resolves with the transformed image", async () => {
    const output: MorphResult = { url: "https://cdn/out.png" };
    mocks.morphImage.mockResolvedValue(output);

    const { result } = renderHook(() => useMorphImage(), { wrapper });
    result.current.mutate({ imageData: "data:image/png;base64,AAAA", prompt: "anime" });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(output);
    expect(mocks.morphImage).toHaveBeenCalledWith({
      imageData: "data:image/png;base64,AAAA",
      prompt: "anime",
    });
  });

  it("surfaces the error on failure", async () => {
    mocks.morphImage.mockRejectedValue(new Error("nope"));

    const { result } = renderHook(() => useMorphImage(), { wrapper });
    result.current.mutate({ imageData: "x", prompt: "y" });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error?.message).toBe("nope");
  });
});
