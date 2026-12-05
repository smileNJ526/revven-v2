/**
 * @file Tests (newsletter-generator): the result panel — fetching/empty/articles
 *   states plus the generate and copy actions and the rendered draft.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing (react-markdown renders for real).
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/v2/features/newsletter-generator/api";
import { NewsletterResult } from "@/v2/features/newsletter-generator/NewsletterResult";

const articles: readonly NewsArticle[] = [
  { title: "First article", description: "d1", url: "u1", source: "Src A", publishedAt: "p" },
  { title: "Second article", description: "d2", url: "u2", source: "Src B", publishedAt: "p" },
];

function baseProps() {
  return {
    isFetching: false,
    isGenerating: false,
    articles: [] as readonly NewsArticle[],
    selected: new Set<number>(),
    newsletter: null as string | null,
    onToggle: vi.fn(),
    onGenerate: vi.fn(),
    onCopy: vi.fn(),
  };
}

describe("NewsletterResult", () => {
  it("shows the empty placeholder before any fetch", () => {
    render(<NewsletterResult {...baseProps()} />);
    expect(screen.getByText(/fetch news to start/i)).toBeInTheDocument();
  });

  it("shows the fetching state", () => {
    render(<NewsletterResult {...baseProps()} isFetching />);
    expect(screen.getByTestId("newsletter-fetching")).toBeInTheDocument();
  });

  it("renders the article list and toggles selection", async () => {
    const props = { ...baseProps(), articles };
    render(<NewsletterResult {...props} />);

    expect(screen.getByText("First article")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /select first article/i }));
    expect(props.onToggle).toHaveBeenCalledWith(0);
  });

  it("disables generate when nothing is selected", () => {
    render(<NewsletterResult {...baseProps()} articles={articles} />);
    expect(screen.getByRole("button", { name: /generate newsletter/i })).toBeDisabled();
  });

  it("calls onGenerate when at least one article is selected", async () => {
    const props = { ...baseProps(), articles, selected: new Set<number>([0]) };
    render(<NewsletterResult {...props} />);
    await userEvent.click(screen.getByRole("button", { name: /generate newsletter/i }));
    expect(props.onGenerate).toHaveBeenCalledTimes(1);
  });

  it("shows the generating state", () => {
    render(
      <NewsletterResult {...baseProps()} articles={articles} selected={new Set([0])} isGenerating />,
    );
    expect(screen.getByTestId("newsletter-generating")).toBeInTheDocument();
  });

  it("renders the draft and calls onCopy", async () => {
    const props = {
      ...baseProps(),
      articles,
      selected: new Set<number>([0]),
      newsletter: "# Weekly Brief",
    };
    render(<NewsletterResult {...props} />);

    expect(screen.getByRole("heading", { name: /weekly brief/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /copy text/i }));
    expect(props.onCopy).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /copied/i })).toBeInTheDocument();
  });
});
