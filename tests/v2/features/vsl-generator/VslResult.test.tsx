/**
 * @file Tests (vsl-generator): the result panel's empty/loading/script states + actions.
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
import { VslResult } from "@/v2/features/vsl-generator/VslResult";

const noop = { onGenerate: vi.fn(), onRefine: vi.fn(), onDownload: vi.fn() };

describe("VslResult", () => {
  it("prompts to select a project when none is active", () => {
    render(<VslResult isPending={false} hasProject={false} script={null} {...noop} />);
    expect(screen.getByText(/select or create a project/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(<VslResult isPending hasProject script={null} {...noop} />);
    expect(screen.getByTestId("vsl-loading")).toBeInTheDocument();
  });

  it("shows the empty state with a generate button when a project is selected", async () => {
    const onGenerate = vi.fn();
    render(
      <VslResult
        isPending={false}
        hasProject
        script={null}
        onGenerate={onGenerate}
        onRefine={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/your script will appear here/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /generate script/i }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("renders the script and triggers regenerate + download", async () => {
    const onGenerate = vi.fn();
    const onDownload = vi.fn();
    render(
      <VslResult
        isPending={false}
        hasProject
        script="This is the VSL script."
        onGenerate={onGenerate}
        onRefine={vi.fn()}
        onDownload={onDownload}
      />,
    );
    expect(screen.getByText(/this is the vsl script/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /regenerate/i }));
    expect(onGenerate).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole("button", { name: /download script/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("submits a refinement instruction", async () => {
    const onRefine = vi.fn();
    render(
      <VslResult
        isPending={false}
        hasProject
        script="Some script."
        onGenerate={vi.fn()}
        onRefine={onRefine}
        onDownload={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText(/refine the script/i), "punchier opening");
    await userEvent.click(screen.getByRole("button", { name: /^refine$/i }));
    expect(onRefine).toHaveBeenCalledWith("punchier opening");
  });

  it("ignores an empty refinement", async () => {
    const onRefine = vi.fn();
    render(
      <VslResult
        isPending={false}
        hasProject
        script="Some script."
        onGenerate={vi.fn()}
        onRefine={onRefine}
        onDownload={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^refine$/i }));
    expect(onRefine).not.toHaveBeenCalled();
  });
});
