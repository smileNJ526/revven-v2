/**
 * @file Tests (persona-generator): the result panel — empty/loading/success and
 *   the copy/download actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; renders and asserts the state it
 * is handed.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PersonaResult } from "@/v2/features/persona-generator/PersonaResult";

const content = "### PERSONA 1: Alice\nA busy CMO.\n\n### PERSONA 2: Bob\nA frugal founder.";

describe("PersonaResult", () => {
  it("shows the empty placeholder before any run", () => {
    render(
      <PersonaResult
        isPending={false}
        content=""
        currentPersona={0}
        onCopyAll={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/your generated personas will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state with the current persona number", () => {
    render(
      <PersonaResult
        isPending
        content=""
        currentPersona={2}
        onCopyAll={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByTestId("persona-loading")).toBeInTheDocument();
    expect(screen.getByText(/drafting persona 2 of 3/i)).toBeInTheDocument();
  });

  it("renders the parsed persona names on success", () => {
    render(
      <PersonaResult
        isPending={false}
        content={content}
        currentPersona={0}
        onCopyAll={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Bob")).toBeInTheDocument();
  });

  it("invokes copy and download handlers", async () => {
    const onCopyAll = vi.fn();
    const onDownload = vi.fn();
    render(
      <PersonaResult
        isPending={false}
        content={content}
        currentPersona={0}
        onCopyAll={onCopyAll}
        onDownload={onDownload}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: /copy all/i }));
    await userEvent.click(screen.getByRole("button", { name: /export \.txt/i }));

    expect(onCopyAll).toHaveBeenCalledTimes(1);
    expect(onDownload).toHaveBeenCalledTimes(1);
  });

  it("hides the actions while pending with no content", () => {
    render(
      <PersonaResult
        isPending
        content=""
        currentPersona={1}
        onCopyAll={vi.fn()}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.queryByRole("button", { name: /copy all/i })).not.toBeInTheDocument();
  });
});
