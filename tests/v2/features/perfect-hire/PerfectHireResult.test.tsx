/**
 * @file Tests (perfect-hire): the results viewer — renders all sections and
 *   fires the copy/start-over/view-saved callbacks.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; callbacks are spies.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { HirePackageContent } from "@/v2/features/perfect-hire/api";
import { PerfectHireResult } from "@/v2/features/perfect-hire/PerfectHireResult";

const content: HirePackageContent = {
  jobPosting: "Role: Social Media Manager",
  whereToPost: "LinkedIn",
  sourcingStrategy: "Referrals",
  screeningProcess: "Portfolio review",
  interviewScript: "Tell me about…",
  testProject: "Draft a week of posts",
  onboarding: "Day 1 setup",
  quickReference: "Summary",
};

describe("PerfectHireResult", () => {
  it("renders every section heading and its content", () => {
    render(
      <PerfectHireResult
        content={content}
        onCopyAll={vi.fn()}
        onStartOver={vi.fn()}
        onViewSaved={vi.fn()}
      />,
    );
    expect(screen.getByRole("heading", { name: /job posting/i })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: /quick reference card/i })).toBeInTheDocument();
    expect(screen.getByText("Role: Social Media Manager")).toBeInTheDocument();
  });

  it("fires the action callbacks", async () => {
    const onCopyAll = vi.fn();
    const onStartOver = vi.fn();
    const onViewSaved = vi.fn();
    render(
      <PerfectHireResult
        content={content}
        onCopyAll={onCopyAll}
        onStartOver={onStartOver}
        onViewSaved={onViewSaved}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: /copy all/i }));
    await userEvent.click(screen.getByRole("button", { name: /view saved/i }));
    await userEvent.click(screen.getByRole("button", { name: /start over/i }));

    expect(onCopyAll).toHaveBeenCalledTimes(1);
    expect(onViewSaved).toHaveBeenCalledTimes(1);
    expect(onStartOver).toHaveBeenCalledTimes(1);
  });
});
