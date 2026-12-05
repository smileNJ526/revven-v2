/**
 * @file Tests (avatar-video): the result panel — loading, empty, success, and
 *   the download action.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AvatarResult } from "@/v2/features/avatar-video/AvatarResult";

describe("AvatarResult", () => {
  it("shows the empty placeholder before any run", () => {
    render(
      <AvatarResult
        isPending={false}
        statusMessage={null}
        videoUrl={null}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByText(/your avatar video will appear here/i)).toBeInTheDocument();
  });

  it("shows the loading state with the status message", () => {
    render(
      <AvatarResult
        isPending
        statusMessage="Rendering frames…"
        videoUrl={null}
        onDownload={vi.fn()}
      />,
    );
    expect(screen.getByTestId("avatar-loading")).toBeInTheDocument();
    expect(screen.getByText(/rendering frames/i)).toBeInTheDocument();
  });

  it("renders the video and download button on success", async () => {
    const onDownload = vi.fn();
    render(
      <AvatarResult
        isPending={false}
        statusMessage={null}
        videoUrl="https://cdn/video.mp4"
        onDownload={onDownload}
      />,
    );

    const video = screen.getByLabelText(/generated avatar video/i);
    expect(video).toHaveAttribute("src", "https://cdn/video.mp4");

    await userEvent.click(screen.getByRole("button", { name: /download video/i }));
    expect(onDownload).toHaveBeenCalledTimes(1);
  });
});
