/**
 * @file Tests (content-calendar): ScheduledPostsView — the loading/empty
 *   states, inline caption edit + save, and cancel wiring.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ScheduledPostsView } from "@/v2/features/content-calendar/ScheduledPostsView";
import type { ScheduledPost } from "@/v2/features/content-calendar/types";

const post: ScheduledPost = {
  id: "post1",
  content: "Original caption",
  scheduledFor: "2026-03-02T10:00:00.000Z",
  status: "scheduled",
  platforms: [{ platform: "instagram", accountId: "a1" }],
};

describe("ScheduledPostsView", () => {
  it("shows a loading state", () => {
    render(<ScheduledPostsView posts={[]} isLoading onEdit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText(/Loading/i)).toBeInTheDocument();
  });

  it("shows an empty state", () => {
    render(<ScheduledPostsView posts={[]} isLoading={false} onEdit={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText(/No scheduled posts/i)).toBeInTheDocument();
  });

  it("cancels a post", () => {
    const onCancel = vi.fn();
    render(
      <ScheduledPostsView posts={[post]} isLoading={false} onEdit={vi.fn()} onCancel={onCancel} />,
    );
    fireEvent.click(screen.getByLabelText("Cancel post"));
    expect(onCancel).toHaveBeenCalledWith("post1");
  });

  it("edits a post's caption inline", () => {
    const onEdit = vi.fn();
    render(<ScheduledPostsView posts={[post]} isLoading={false} onEdit={onEdit} onCancel={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Edit post"));
    const textarea = screen.getByDisplayValue("Original caption");
    fireEvent.change(textarea, { target: { value: "New caption" } });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    expect(onEdit).toHaveBeenCalledWith(
      "post1",
      expect.objectContaining({ caption: "New caption" }),
    );
  });
});
