/**
 * @file Tests (transcription): TranscriptCard presentational component.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  TranscriptCard,
  type TranscriptCardProps,
} from "@/v2/features/transcription/TranscriptCard";

function makeProps(overrides: Partial<TranscriptCardProps> = {}): TranscriptCardProps {
  return {
    transcription: "",
    onTranscriptionChange: vi.fn(),
    isLoading: false,
    onCopy: vi.fn(),
    onDownload: vi.fn(),
    ...overrides,
  };
}

describe("TranscriptCard", () => {
  it("shows the empty-state placeholder when there is no transcript and not loading", () => {
    render(<TranscriptCard {...makeProps()} />);
    expect(screen.getByText(/your transcript will appear here/i)).toBeInTheDocument();
  });

  it("shows a loading spinner while transcribing", () => {
    render(<TranscriptCard {...makeProps({ isLoading: true })} />);
    expect(screen.getByText(/transcribing your audio/i)).toBeInTheDocument();
  });

  it("renders the transcript textarea when text is present", () => {
    render(<TranscriptCard {...makeProps({ transcription: "Hello world" })} />);
    expect(screen.getByDisplayValue("Hello world")).toBeInTheDocument();
  });

  it("shows copy and download buttons when transcript is present", () => {
    render(<TranscriptCard {...makeProps({ transcription: "Hello world" })} />);
    expect(screen.getByRole("button", { name: /copy/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /download/i })).toBeInTheDocument();
  });

  it("hides copy/download/save buttons when there is no transcript", () => {
    render(<TranscriptCard {...makeProps({ transcription: "" })} />);
    expect(screen.queryByRole("button", { name: /copy/i })).not.toBeInTheDocument();
  });

  it("shows the Save button when onSave is provided and transcript is present", () => {
    render(<TranscriptCard {...makeProps({ transcription: "Hi", onSave: vi.fn() })} />);
    expect(screen.getByRole("button", { name: /save transcript/i })).toBeInTheDocument();
  });

  it("hides the Save button when onSave is not provided", () => {
    render(<TranscriptCard {...makeProps({ transcription: "Hi" })} />);
    expect(screen.queryByRole("button", { name: /save transcript/i })).not.toBeInTheDocument();
  });

  it("calls onCopy when Copy is clicked", async () => {
    const onCopy = vi.fn();
    render(<TranscriptCard {...makeProps({ transcription: "Hi", onCopy })} />);
    await userEvent.click(screen.getByRole("button", { name: /copy/i }));
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it("displays word count for non-empty transcripts", () => {
    render(<TranscriptCard {...makeProps({ transcription: "one two three" })} />);
    expect(screen.getByText(/3 words/i)).toBeInTheDocument();
  });
});
