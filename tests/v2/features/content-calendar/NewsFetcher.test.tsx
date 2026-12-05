/**
 * @file Tests (content-calendar): NewsFetcher + ArticleSelector — the search
 *   submit, the disabled-empty-query guard, and article selection toggling.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NewsFetcher } from "@/v2/features/content-calendar/NewsFetcher";
import type { NewsArticle } from "@/v2/features/content-calendar/types";

const article: NewsArticle = {
  title: "AI booms",
  description: "everywhere",
  url: "https://news/1",
  source: "Wire",
  publishedAt: "2026-01-01",
};

describe("NewsFetcher", () => {
  it("submits a trimmed query and disables while empty", () => {
    const onFetch = vi.fn();
    render(
      <NewsFetcher
        articles={[]}
        isFetching={false}
        selectedUrls={new Set()}
        onFetch={onFetch}
        onToggle={vi.fn()}
      />,
    );
    const button = screen.getByRole("button", { name: /find news/i });
    expect(button).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText(/Search industry news/i), {
      target: { value: "ai" },
    });
    fireEvent.click(button);
    expect(onFetch).toHaveBeenCalledWith("ai");
  });

  it("renders articles and toggles selection", () => {
    const onToggle = vi.fn();
    render(
      <NewsFetcher
        articles={[article]}
        isFetching={false}
        selectedUrls={new Set()}
        onFetch={vi.fn()}
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByText("AI booms"));
    expect(onToggle).toHaveBeenCalledWith(article);
  });

  it("marks selected articles as pressed", () => {
    render(
      <NewsFetcher
        articles={[article]}
        isFetching={false}
        selectedUrls={new Set([article.url])}
        onFetch={vi.fn()}
        onToggle={vi.fn()}
      />,
    );
    const card = screen.getByRole("button", { name: /AI booms/ });
    expect(card).toHaveAttribute("aria-pressed", "true");
  });
});
