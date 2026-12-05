/**
 * @file Tests (vector-generator): the preview panel's loading/empty/result states.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; drives the DOM as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { VectorPreview } from "@/v2/features/vector-generator/VectorPreview";

describe("VectorPreview", () => {
  it("shows the idle placeholder before any generation", () => {
    render(<VectorPreview isPending={false} result={null} onDownload={vi.fn()} />);
    expect(screen.getByText(/your vector will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(<VectorPreview isPending result={null} onDownload={vi.fn()} />);
    expect(screen.getByTestId("vector-loading")).toBeInTheDocument();
  });

  it("renders the vector image and triggers download", async () => {
    const onDownload = vi.fn();
    render(
      <VectorPreview
        isPending={false}
        result={{ url: "https://cdn/vector.svg", fileName: "panda.svg" }}
        onDownload={onDownload}
      />,
    );

    const image = screen.getByRole("img", { name: /generated vector/i });
    expect(image).toHaveAttribute("src", "https://cdn/vector.svg");

    await userEvent.click(screen.getByRole("button", { name: /download svg/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
