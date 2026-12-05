/**
 * @file Tests (news-jacking-youtube): the result panel — loading, empty, and
 *   success rendering plus the copy action.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { GeneratedScript } from "@/v2/features/news-jacking-youtube/api";
import { NewsJackingResult } from "@/v2/features/news-jacking-youtube/NewsJackingResult";

const result: GeneratedScript = {
  script: "This is the script body.",
  hooks: ["Hook one"],
  thumbnails: ["Thumb idea"],
  tags: ["ai", "news"],
};

describe("NewsJackingResult", () => {
  it("shows the empty placeholder before any result", () => {
    render(<NewsJackingResult isPending={false} result={null} onCopy={vi.fn()} />);
    expect(screen.getByText(/your script will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading state while generating", () => {
    render(<NewsJackingResult isPending result={null} onCopy={vi.fn()} />);
    expect(screen.getByTestId("news-jacking-loading")).toBeInTheDocument();
  });

  it("renders the script and its assets on success", () => {
    render(<NewsJackingResult isPending={false} result={result} onCopy={vi.fn()} />);
    expect(screen.getByText(/this is the script body/i)).toBeInTheDocument();
    expect(screen.getByText("Hook one")).toBeInTheDocument();
    expect(screen.getByText("Thumb idea")).toBeInTheDocument();
    expect(screen.getByText("ai")).toBeInTheDocument();
  });

  it("invokes onCopy when the copy button is clicked", async () => {
    const onCopy = vi.fn();
    render(<NewsJackingResult isPending={false} result={result} onCopy={onCopy} />);
    await userEvent.click(screen.getByRole("button", { name: /copy script/i }));
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("omits empty asset sections", () => {
    render(
      <NewsJackingResult
        isPending={false}
        result={{ script: "s", hooks: [], thumbnails: [], tags: [] }}
        onCopy={vi.fn()}
      />,
    );
    expect(screen.queryByText(/^hooks$/i)).not.toBeInTheDocument();
  });
});
