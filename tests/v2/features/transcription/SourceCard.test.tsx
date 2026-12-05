/**
 * @file Tests (transcription): SourceCard presentational component.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SourceCard, type SourceCardProps } from "@/v2/features/transcription/SourceCard";

function makeProps(overrides: Partial<SourceCardProps> = {}): SourceCardProps {
  return {
    activeTab: "upload",
    onTabChange: vi.fn(),
    formatMode: "smart",
    onFormatModeChange: vi.fn(),
    url: "",
    onUrlChange: vi.fn(),
    files: [],
    onFilesSelected: vi.fn(),
    onRemoveFile: vi.fn(),
    onCopyText: vi.fn(),
    isLoading: false,
    isRecording: false,
    onTranscribeUrl: vi.fn(),
    onTranscribeFiles: vi.fn(),
    onToggleRecord: vi.fn(),
    ...overrides,
  };
}

describe("SourceCard", () => {
  it("renders the three source tabs", () => {
    render(<SourceCard {...makeProps()} />);
    expect(screen.getByRole("tab", { name: /upload/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /url/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /record/i })).toBeInTheDocument();
  });

  it("shows the upload drop zone when the upload tab is active", () => {
    render(<SourceCard {...makeProps({ activeTab: "upload" })} />);
    expect(screen.getByText(/drop a file here/i)).toBeInTheDocument();
  });

  it("shows the URL input when the url tab is active", () => {
    render(<SourceCard {...makeProps({ activeTab: "url" })} />);
    expect(screen.getByLabelText(/direct audio url/i)).toBeInTheDocument();
  });

  it("shows the record button when the record tab is active", () => {
    render(<SourceCard {...makeProps({ activeTab: "record" })} />);
    expect(screen.getByRole("button", { name: /start recording/i })).toBeInTheDocument();
  });

  it("shows 'Stop recording' button while recording", () => {
    render(<SourceCard {...makeProps({ activeTab: "record", isRecording: true })} />);
    expect(screen.getByRole("button", { name: /stop recording/i })).toBeInTheDocument();
  });

  it("calls onTabChange when a tab is clicked", async () => {
    const onTabChange = vi.fn();
    render(<SourceCard {...makeProps({ onTabChange })} />);
    await userEvent.click(screen.getByRole("tab", { name: /url/i }));
    expect(onTabChange).toHaveBeenCalledWith("url");
  });

  it("disables the Transcribe button when no files are queued", () => {
    render(<SourceCard {...makeProps({ activeTab: "upload", files: [] })} />);
    expect(screen.getByRole("button", { name: /transcribe/i })).toBeDisabled();
  });

  it("shows the format mode selector", () => {
    render(<SourceCard {...makeProps()} />);
    expect(screen.getByLabelText(/output style/i)).toBeInTheDocument();
  });

  it("renders file names when files are queued", () => {
    const file = new File(["data"], "audio.mp3", { type: "audio/mpeg" });
    const files = [{ file, status: "pending" as const }];
    render(<SourceCard {...makeProps({ files })} />);
    expect(screen.getByText("audio.mp3")).toBeInTheDocument();
  });
});
