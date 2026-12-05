/**
 * @file Tests (morph-me): the brief form — upload gating, style selection, and
 *   the assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks only the side-effecting notify sibling;
 * everything else renders and is driven as a user would.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MorphStyle } from "@/v2/features/morph-me/api";
import { MorphForm } from "@/v2/features/morph-me/MorphForm";

const notifyDanger = vi.hoisted(() => vi.fn());

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: notifyDanger, info: vi.fn(), warning: vi.fn() },
}));

const styles: MorphStyle[] = [
  { id: "s1", name: "Anime", thumbnail: "https://cdn/a.png", prompt: "anime prompt" },
  { id: "s2", name: "Comic", thumbnail: "https://cdn/c.png", prompt: "comic prompt" },
];

function makeFile(name = "selfie.png", type = "image/png", size = 1024): File {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("MorphForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a loading placeholder while styles load", () => {
    render(
      <MorphForm
        styles={[]}
        stylesLoading
        isPending={false}
        selectedStyleId={null}
        onGenerate={vi.fn()}
      />,
    );
    expect(screen.getByTestId("morph-styles-loading")).toBeInTheDocument();
  });

  it("renders the style options", () => {
    render(
      <MorphForm
        styles={styles}
        stylesLoading={false}
        isPending={false}
        selectedStyleId={null}
        onGenerate={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /anime/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /comic/i })).toBeInTheDocument();
  });

  it("disables style buttons until an image is uploaded", () => {
    render(
      <MorphForm
        styles={styles}
        stylesLoading={false}
        isPending={false}
        selectedStyleId={null}
        onGenerate={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /anime/i })).toBeDisabled();
  });

  it("submits the assembled brief after upload + style pick", async () => {
    const onGenerate = vi.fn();
    render(
      <MorphForm
        styles={styles}
        stylesLoading={false}
        isPending={false}
        selectedStyleId={null}
        onGenerate={onGenerate}
      />,
    );

    await userEvent.upload(screen.getByLabelText(/upload a selfie/i), makeFile());
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /anime/i })).toBeEnabled();
    });

    await userEvent.click(screen.getByRole("button", { name: /anime/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    const arg = onGenerate.mock.calls[0]?.[0] as { imageData: string; prompt: string };
    expect(arg.prompt).toBe("anime prompt");
    expect(arg.imageData).toMatch(/^data:/);
  });

  it("rejects an oversized upload with a notification", async () => {
    render(
      <MorphForm
        styles={styles}
        stylesLoading={false}
        isPending={false}
        selectedStyleId={null}
        onGenerate={vi.fn()}
      />,
    );

    const big = makeFile("big.png", "image/png", 11 * 1024 * 1024);
    await userEvent.upload(screen.getByLabelText(/upload a selfie/i), big);

    expect(notifyDanger).toHaveBeenCalled();
  });

  it("disables inputs while a transformation is pending", () => {
    render(
      <MorphForm
        styles={styles}
        stylesLoading={false}
        isPending
        selectedStyleId="s1"
        onGenerate={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /anime/i })).toBeDisabled();
  });
});
