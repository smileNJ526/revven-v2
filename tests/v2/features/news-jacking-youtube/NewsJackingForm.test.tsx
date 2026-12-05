/**
 * @file Tests (news-jacking-youtube): the brief form — project creation, news
 *   search, article selection, and assembled generate payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; everything renders and is driven
 * as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { NewsArticle } from "@/v2/features/news-jacking-youtube/api";
import { NewsJackingForm } from "@/v2/features/news-jacking-youtube/NewsJackingForm";

const article: NewsArticle = { title: "Big AI breakthrough", url: "https://news/ai", source: "TechTimes" };

function baseProps() {
  return {
    userId: "user-1",
    brandVoices: [],
    articles: [] as readonly NewsArticle[],
    isCreating: false,
    isSearching: false,
    isGenerating: false,
    niche: "",
    hasProject: false,
    onCreateProject: vi.fn(),
    onSearch: vi.fn(),
    onGenerate: vi.fn(),
  };
}

describe("NewsJackingForm", () => {
  it("disables create until name and niche are filled", async () => {
    render(<NewsJackingForm {...baseProps()} />);
    const submit = screen.getByRole("button", { name: /create project/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/project name/i), "Tech");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/your niche/i), "AI");
    expect(submit).toBeEnabled();
  });

  it("submits the create payload with trimmed values", async () => {
    const props = baseProps();
    render(<NewsJackingForm {...props} />);

    await userEvent.type(screen.getByLabelText(/project name/i), "  Tech  ");
    await userEvent.type(screen.getByLabelText(/your niche/i), "  AI  ");
    await userEvent.click(screen.getByRole("button", { name: /create project/i }));

    expect(props.onCreateProject).toHaveBeenCalledWith({
      projectName: "Tech",
      niche: "AI",
      brandVoiceId: null,
    });
  });

  it("hides the news + config sections until a project exists", () => {
    render(<NewsJackingForm {...baseProps()} />);
    expect(screen.queryByRole("button", { name: /find news/i })).not.toBeInTheDocument();
  });

  it("runs a search using the project niche when keywords are empty", async () => {
    const props = { ...baseProps(), hasProject: true, niche: "AI and tech" };
    render(<NewsJackingForm {...props} />);

    await userEvent.click(screen.getByRole("button", { name: /find news/i }));

    expect(props.onSearch).toHaveBeenCalledTimes(1);
    const call = props.onSearch.mock.calls[0]?.[0] as { query: string; fromDate: string };
    expect(call.query).toBe("AI and tech");
    expect(call.fromDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("selects an article and generates a script with the assembled brief", async () => {
    const props = { ...baseProps(), hasProject: true, niche: "AI", articles: [article] };
    render(<NewsJackingForm {...props} />);

    await userEvent.click(screen.getByRole("button", { name: /big ai breakthrough/i }));
    await userEvent.click(screen.getByRole("button", { name: /generate shorts script/i }));

    expect(props.onGenerate).toHaveBeenCalledWith({
      newsArticle: article,
      scriptType: "shorts",
      angle: "",
      targetDuration: "10-15 minutes",
    });
  });

  it("shows the duration selector only for long-form scripts", async () => {
    const props = { ...baseProps(), hasProject: true, articles: [article] };
    render(<NewsJackingForm {...props} />);

    await userEvent.click(screen.getByRole("button", { name: /big ai breakthrough/i }));
    expect(screen.queryByLabelText(/target duration/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /long-form/i }));
    expect(screen.getByLabelText(/target duration/i)).toBeInTheDocument();
  });

  it("disables the generate button while generating", async () => {
    const props = { ...baseProps(), hasProject: true, articles: [article], isGenerating: true };
    render(<NewsJackingForm {...props} />);

    await userEvent.click(screen.getByRole("button", { name: /big ai breakthrough/i }));
    expect(screen.getByRole("button", { name: /generating script/i })).toBeDisabled();
  });
});
