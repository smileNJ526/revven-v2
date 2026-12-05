/**
 * @file Tests (web-scraper): the brief form — url gating, options, and payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks only the side-effecting notify sibling;
 * everything else renders and is driven as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScraperForm } from "@/v2/features/web-scraper/ScraperForm";

const notifyDanger = vi.hoisted(() => vi.fn());

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: notifyDanger, info: vi.fn(), warning: vi.fn() },
}));

describe("ScraperForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit until a url is entered", async () => {
    render(<ScraperForm isPending={false} onScrape={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /scrape page/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/website url/i), "https://example.com");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onScrape = vi.fn();
    render(<ScraperForm isPending={false} onScrape={onScrape} />);

    await userEvent.type(screen.getByLabelText(/website url/i), "https://example.com");
    await userEvent.click(screen.getByRole("button", { name: /scrape page/i }));

    expect(onScrape).toHaveBeenCalledTimes(1);
    expect(onScrape).toHaveBeenCalledWith({
      url: "https://example.com",
      format: "Markdown",
      mainContentOnly: true,
      includeScreenshots: false,
      textOnly: false,
      waitSeconds: 0,
    });
  });

  it("rejects a url without http(s) with a notification", async () => {
    const onScrape = vi.fn();
    render(<ScraperForm isPending={false} onScrape={onScrape} />);

    await userEvent.type(screen.getByLabelText(/website url/i), "example.com");
    await userEvent.click(screen.getByRole("button", { name: /scrape page/i }));

    expect(notifyDanger).toHaveBeenCalled();
    expect(onScrape).not.toHaveBeenCalled();
  });

  it("includes toggled options and the chosen format in the payload", async () => {
    const onScrape = vi.fn();
    render(<ScraperForm isPending={false} onScrape={onScrape} />);

    await userEvent.type(screen.getByLabelText(/website url/i), "https://example.com");
    await userEvent.selectOptions(screen.getByLabelText(/^format$/i), "Both");
    await userEvent.click(screen.getByLabelText(/include screenshot/i));
    await userEvent.click(screen.getByLabelText(/text only/i));
    await userEvent.selectOptions(screen.getByLabelText(/wait before scraping/i), "3");
    await userEvent.click(screen.getByRole("button", { name: /scrape page/i }));

    expect(onScrape).toHaveBeenCalledWith(
      expect.objectContaining({
        format: "Both",
        includeScreenshots: true,
        textOnly: true,
        waitSeconds: 3,
      }),
    );
  });

  it("blocks submit and shows a pending label while scraping", () => {
    render(<ScraperForm isPending onScrape={vi.fn()} />);
    expect(screen.getByRole("button", { name: /scraping page/i })).toBeDisabled();
  });
});
