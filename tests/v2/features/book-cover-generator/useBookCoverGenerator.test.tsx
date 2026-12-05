/**
 * @file Tests (book-cover-generator): the generate mutation hook.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module
 * ("@/v2/features/book-cover-generator/api").
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import type { BookCoverInput } from "@/v2/features/book-cover-generator/api";
import {
  bookCoverGeneratorKeys,
  useGenerateBookCover,
} from "@/v2/features/book-cover-generator/useBookCoverGenerator";

const mockGenerate = vi.hoisted(() => vi.fn<(input: BookCoverInput) => Promise<string>>());

vi.mock("@/v2/features/book-cover-generator/api", () => ({
  generateBookCover: mockGenerate,
}));

const input: BookCoverInput = {
  title: "The Midnight Library",
  author: "Jane Doe",
  genre: "Fiction",
  style: "Modern and Professional",
  additionalDetails: "",
};

function createWrapper(queryClient: ReturnType<typeof createTestQueryClient>) {
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe("useGenerateBookCover", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes a stable namespaced mutation key", () => {
    expect(bookCoverGeneratorKeys.generate).toEqual(["v2", "bookCoverGenerator", "generate"]);
  });

  it("returns the generated image url on success", async () => {
    mockGenerate.mockResolvedValue("https://cdn/cover.png");
    const { result: hook } = renderHook(() => useGenerateBookCover(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isSuccess).toBe(true);
    });
    expect(hook.current.data).toBe("https://cdn/cover.png");
    expect(mockGenerate).toHaveBeenCalledWith(input);
  });

  it("surfaces service failures as ApiError", async () => {
    mockGenerate.mockRejectedValue(new ApiError("nope", "empty_result"));
    const { result: hook } = renderHook(() => useGenerateBookCover(), {
      wrapper: createWrapper(createTestQueryClient()),
    });

    hook.current.mutate(input);

    await waitFor(() => {
      expect(hook.current.isError).toBe(true);
    });
    expect(hook.current.error).toBeInstanceOf(ApiError);
  });
});
