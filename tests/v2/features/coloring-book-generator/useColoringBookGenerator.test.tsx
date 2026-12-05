/**
 * @file Tests (coloring-book-generator): the React Query bindings — key shape,
 *   query gating via skipToken, and mutation success/failure surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the service module.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { createTestQueryClient } from "@tests/v2/utils";
import {
  coloringBookKeys,
  useColoringBookProject,
  useCompletedLoras,
  useConvertImageToColoringPage,
  useCreateColoringBookProject,
  useExportColoringBookPdf,
  useGenerateColoringBookCover,
  useGenerateColoringPage,
  useUpdateColoringBookProject,
} from "@/v2/features/coloring-book-generator/useColoringBookGenerator";

const api = vi.hoisted(() => ({
  fetchColoringBookProject: vi.fn(),
  listCompletedLoras: vi.fn(),
  generateColoringPage: vi.fn(),
  convertImageToColoringPage: vi.fn(),
  generateColoringBookCover: vi.fn(),
  exportColoringBookPdf: vi.fn(),
  createColoringBookProject: vi.fn(),
  updateColoringBookProject: vi.fn(),
}));

vi.mock("@/v2/features/coloring-book-generator/api", () => api);

function createWrapper(): (props: { children: ReactNode }) => ReactElement {
  const client = createTestQueryClient();
  return function Wrapper({ children }: { children: ReactNode }): ReactElement {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("coloringBookKeys", () => {
  it("namespaces every key under ['v2','coloringBook']", () => {
    expect(coloringBookKeys.root).toEqual(["v2", "coloringBook"]);
    expect(coloringBookKeys.project("p1")).toEqual(["v2", "coloringBook", "project", "p1"]);
    expect(coloringBookKeys.loras("u1")).toEqual(["v2", "coloringBook", "loras", "u1"]);
  });
});

describe("useColoringBookProject", () => {
  it("stays idle (skipToken) while the id is undefined", () => {
    renderHook(() => useColoringBookProject(undefined), { wrapper: createWrapper() });
    expect(api.fetchColoringBookProject).not.toHaveBeenCalled();
  });

  it("fetches and returns the project when an id is given", async () => {
    const project = { id: "p1", title: "T", authorName: "A", theme: "animals" };
    api.fetchColoringBookProject.mockResolvedValue(project);
    const { result } = renderHook(() => useColoringBookProject("p1"), { wrapper: createWrapper() });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toEqual(project);
    expect(api.fetchColoringBookProject).toHaveBeenCalledWith("p1");
  });
});

describe("useCompletedLoras", () => {
  it("stays idle while the user id is undefined", () => {
    renderHook(() => useCompletedLoras(undefined), { wrapper: createWrapper() });
    expect(api.listCompletedLoras).not.toHaveBeenCalled();
  });

  it("lists the LoRAs when a user id is given", async () => {
    api.listCompletedLoras.mockResolvedValue([{ id: "l1", name: "Cats", loraUrl: "u", triggerPhrase: null, thumbnailUrl: null }]);
    const { result } = renderHook(() => useCompletedLoras("u1"), { wrapper: createWrapper() });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toHaveLength(1);
  });
});

describe("mutations", () => {
  it("generateColoringPage resolves with the page", async () => {
    api.generateColoringPage.mockResolvedValue({ imageUrl: "u", prompt: "", message: "" });
    const { result } = renderHook(() => useGenerateColoringPage(), { wrapper: createWrapper() });
    result.current.mutate({ theme: "x", pageNumber: 1, totalPages: 5, bookSize: "8.5x11" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data?.imageUrl).toBe("u");
  });

  it("convertImageToColoringPage surfaces failures as ApiError", async () => {
    api.convertImageToColoringPage.mockRejectedValue(new ApiError("nope", "convert_image_error"));
    const { result } = renderHook(() => useConvertImageToColoringPage(), { wrapper: createWrapper() });
    result.current.mutate({ imageUrl: "data:," });
    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });
    expect(result.current.error).toBeInstanceOf(ApiError);
  });

  it("generateColoringBookCover resolves with the url", async () => {
    api.generateColoringBookCover.mockResolvedValue("https://cdn/cover");
    const { result } = renderHook(() => useGenerateColoringBookCover(), { wrapper: createWrapper() });
    result.current.mutate({ title: "t", author: "a", genre: "g", style: "s" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBe("https://cdn/cover");
  });

  it("exportColoringBookPdf resolves with a blob", async () => {
    const blob = new Blob(["pdf"]);
    api.exportColoringBookPdf.mockResolvedValue(blob);
    const { result } = renderHook(() => useExportColoringBookPdf(), { wrapper: createWrapper() });
    result.current.mutate({ title: "t", pages: [] });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(result.current.data).toBeInstanceOf(Blob);
  });

  it("createColoringBookProject forwards input + userId and returns the id", async () => {
    api.createColoringBookProject.mockResolvedValue("new-id");
    const { result } = renderHook(() => useCreateColoringBookProject(), { wrapper: createWrapper() });
    const input = {
      title: "T",
      authorName: "A",
      theme: "animals",
      numPages: 5,
      size: "8.5x11" as const,
      generationMode: "automatic" as const,
    };
    result.current.mutate({ input, userId: "u1" });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.createColoringBookProject).toHaveBeenCalledWith(input, "u1");
    expect(result.current.data).toBe("new-id");
  });

  it("updateColoringBookProject forwards id + patch", async () => {
    api.updateColoringBookProject.mockResolvedValue(undefined);
    const { result } = renderHook(() => useUpdateColoringBookProject(), { wrapper: createWrapper() });
    result.current.mutate({ id: "p1", patch: { title: "New" } });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(api.updateColoringBookProject).toHaveBeenCalledWith("p1", { title: "New" });
  });
});
