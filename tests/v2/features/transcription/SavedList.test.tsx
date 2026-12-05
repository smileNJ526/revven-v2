/**
 * @file Tests (transcription): SavedList presentational component.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SavedList, type SavedListProps } from "@/v2/features/transcription/SavedList";
import type { TranscriptionRow } from "@/v2/features/transcription/api";

const items: TranscriptionRow[] = [
  {
    id: "row-1",
    user_id: "user-123",
    title: "Interview.mp3",
    transcript: "This is the interview transcript content.",
    translated_text: null,
    target_language: null,
    format_mode: "smart",
    created_at: "2026-01-15T10:00:00.000Z",
  },
  {
    id: "row-2",
    user_id: "user-123",
    title: "Song.mp3",
    transcript: "These are the song lyrics.",
    translated_text: "These are translated lyrics.",
    target_language: "Spanish",
    format_mode: "raw",
    created_at: "2026-01-16T12:00:00.000Z",
  },
];

function makeProps(overrides: Partial<SavedListProps> = {}): SavedListProps {
  return {
    items: [],
    isLoading: false,
    error: null,
    deletingId: null,
    onDelete: vi.fn(),
    ...overrides,
  };
}

describe("SavedList", () => {
  it("shows a loading spinner while the list is loading", () => {
    render(<SavedList {...makeProps({ isLoading: true })} />);
    expect(screen.getByTestId("saved-list-loading")).toBeInTheDocument();
  });

  it("shows an error message when the load fails", () => {
    render(<SavedList {...makeProps({ error: "Failed to load saved transcriptions." })} />);
    expect(screen.getByText("Failed to load saved transcriptions.")).toBeInTheDocument();
  });

  it("shows an empty-state message when there are no items", () => {
    render(<SavedList {...makeProps({ items: [] })} />);
    expect(screen.getByTestId("saved-list-empty")).toBeInTheDocument();
  });

  it("renders all item titles", () => {
    render(<SavedList {...makeProps({ items })} />);
    expect(screen.getByText("Interview.mp3")).toBeInTheDocument();
    expect(screen.getByText("Song.mp3")).toBeInTheDocument();
  });

  it("shows the target language for translated items", () => {
    render(<SavedList {...makeProps({ items })} />);
    expect(screen.getByText(/translated to Spanish/i)).toBeInTheDocument();
  });

  it("calls onDelete when the delete button is clicked", async () => {
    const onDelete = vi.fn();
    render(<SavedList {...makeProps({ items, onDelete })} />);
    await userEvent.click(screen.getByRole("button", { name: /delete interview\.mp3/i }));
    expect(onDelete).toHaveBeenCalledWith("row-1");
  });

  it("disables the delete button while deletion is in progress for that item", () => {
    render(<SavedList {...makeProps({ items, deletingId: "row-1" })} />);
    expect(screen.getByRole("button", { name: /delete interview\.mp3/i })).toBeDisabled();
    expect(screen.getByRole("button", { name: /delete song\.mp3/i })).not.toBeDisabled();
  });

  it("shows a count of saved items", () => {
    render(<SavedList {...makeProps({ items })} />);
    expect(screen.getByText("2 saved")).toBeInTheDocument();
  });
});
