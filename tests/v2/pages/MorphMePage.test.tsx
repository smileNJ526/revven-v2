/**
 * @file Tests: Morph Me page — idle/loading/success/error orchestration plus the
 *   download side effect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (fetchMorphStyles + morphImage). The hooks,
 * React Query, and the presentational form/result all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  MorphInput,
  MorphResult,
  MorphStyle,
} from "@/v2/features/morph-me/api";
import { renderWithProviders } from "@tests/v2/utils";
import { MorphMePage } from "@/v2/pages/MorphMePage";

const mocks = vi.hoisted(() => ({
  fetchMorphStyles: vi.fn<() => Promise<MorphStyle[]>>(),
  morphImage: vi.fn<(input: MorphInput) => Promise<MorphResult>>(),
}));

vi.mock("@/v2/features/morph-me/api", () => ({
  fetchMorphStyles: mocks.fetchMorphStyles,
  morphImage: mocks.morphImage,
}));

const styles: MorphStyle[] = [
  { id: "s1", name: "Anime", thumbnail: "https://cdn/a.png", prompt: "anime prompt" },
];
const result: MorphResult = { url: "https://cdn/out.png" };

function makeFile(size = 1024): File {
  const file = new File(["x"], "selfie.png", { type: "image/png" });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

async function uploadAndPick(): Promise<void> {
  await userEvent.upload(screen.getByLabelText(/upload a selfie/i), makeFile());
  await waitFor(() => {
    expect(screen.getByRole("button", { name: /anime/i })).toBeEnabled();
  });
  await userEvent.click(screen.getByRole("button", { name: /anime/i }));
}

describe("MorphMePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchMorphStyles.mockResolvedValue(styles);
  });

  it("shows the idle placeholder before any transformation", async () => {
    renderWithProviders(<MorphMePage />);
    expect(screen.getByText(/will appear here/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /anime/i })).toBeInTheDocument();
    });
  });

  it("renders the transformed image after a successful run", async () => {
    mocks.morphImage.mockResolvedValue(result);
    renderWithProviders(<MorphMePage />);

    await uploadAndPick();

    expect(await screen.findByRole("img", { name: /transformed image/i })).toHaveAttribute(
      "src",
      "https://cdn/out.png",
    );
    expect(mocks.morphImage).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "anime prompt" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mocks.morphImage.mockRejectedValue(
      new ApiError("This violates our content policy.", "morph_image_error"),
    );
    renderWithProviders(<MorphMePage />);

    await uploadAndPick();

    expect(await screen.findByText(/content policy/i)).toBeInTheDocument();
    expect(mocks.morphImage).toHaveBeenCalledTimes(1);

    mocks.morphImage.mockResolvedValue(result);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mocks.morphImage).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByRole("img", { name: /transformed image/i })).toBeInTheDocument();
  });
});
