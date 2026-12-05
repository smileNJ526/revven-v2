/**
 * @file Tests (perfect-hire): the saved list — renders postings, derives titles,
 *   and fires the view/delete callbacks.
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
import type { HirePosting } from "@/v2/features/perfect-hire/api";
import { SavedHireList } from "@/v2/features/perfect-hire/SavedHireList";

const postings: readonly HirePosting[] = [
  {
    id: "hp1",
    createdAt: "2026-01-01T00:00:00.000Z",
    initialDescription: "I need help managing my social media accounts every single day.",
    budgetRange: "$1,000-$2,000/month",
    content: {
      jobPosting: "Role: Social Media Manager\nRemote",
      whereToPost: "LinkedIn",
      sourcingStrategy: "Referrals",
      screeningProcess: "Portfolio",
      interviewScript: "Q1",
      testProject: "Draft posts",
      onboarding: "Setup",
      quickReference: "Summary",
    },
  },
];

describe("SavedHireList", () => {
  it("renders a derived role title and budget", () => {
    render(
      <SavedHireList postings={postings} isDeleting={false} onView={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByText(/social media manager/i)).toBeInTheDocument();
    expect(screen.getByText(/\$1,000-\$2,000\/month/i)).toBeInTheDocument();
  });

  it("fires view and delete with the posting id", async () => {
    const onView = vi.fn();
    const onDelete = vi.fn();
    render(
      <SavedHireList
        postings={postings}
        isDeleting={false}
        onView={onView}
        onDelete={onDelete}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: /view package/i }));
    await userEvent.click(screen.getByRole("button", { name: /^delete/i }));

    expect(onView).toHaveBeenCalledWith("hp1");
    expect(onDelete).toHaveBeenCalledWith("hp1");
  });

  it("disables delete while a delete is in flight", () => {
    render(
      <SavedHireList postings={postings} isDeleting onView={vi.fn()} onDelete={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: /^delete/i })).toBeDisabled();
  });
});
