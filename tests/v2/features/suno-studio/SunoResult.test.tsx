/**
 * @file Tests (suno-studio): the result panel — loading, empty, tracks, lyrics,
 *   and the download/copy actions.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; renders and is driven as a user
 * would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { SunoTrack } from "@/v2/features/suno-studio/api";
import { SunoResult } from "@/v2/features/suno-studio/SunoResult";

const track: SunoTrack = {
  audioUrl: "https://cdn/a.mp3",
  imageUrl: "https://cdn/a.png",
  title: "My Track",
  duration: 120,
};

describe("SunoResult", () => {
  it("shows the loading state while pending", () => {
    render(
      <SunoResult
        mode="music"
        isPending
        tracks={[]}
        lyrics=""
        onDownload={vi.fn()}
        onCopyLyrics={vi.fn()}
      />,
    );
    expect(screen.getByTestId("suno-loading")).toBeInTheDocument();
  });

  it("shows the empty placeholder before any result", () => {
    render(
      <SunoResult
        mode="music"
        isPending={false}
        tracks={[]}
        lyrics=""
        onDownload={vi.fn()}
        onCopyLyrics={vi.fn()}
      />,
    );
    expect(screen.getByText(/your tracks will appear here/i)).toBeInTheDocument();
  });

  it("renders tracks and calls onDownload with the track", async () => {
    const onDownload = vi.fn();
    render(
      <SunoResult
        mode="music"
        isPending={false}
        tracks={[track]}
        lyrics=""
        onDownload={onDownload}
        onCopyLyrics={vi.fn()}
      />,
    );
    expect(screen.getByText("My Track")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /download audio/i }));
    expect(onDownload).toHaveBeenCalledWith(track);
  });

  it("renders lyrics and calls onCopyLyrics", async () => {
    const onCopyLyrics = vi.fn();
    render(
      <SunoResult
        mode="lyrics"
        isPending={false}
        tracks={[]}
        lyrics="la la la"
        onDownload={vi.fn()}
        onCopyLyrics={onCopyLyrics}
      />,
    );
    expect(screen.getByText("la la la")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /copy lyrics/i }));
    expect(onCopyLyrics).toHaveBeenCalledTimes(1);
  });
});
