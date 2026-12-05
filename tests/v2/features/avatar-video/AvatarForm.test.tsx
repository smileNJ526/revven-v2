/**
 * @file Tests (avatar-video): the brief form — submit gating, audio toggle, and
 *   the assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; the component renders and is
 * driven as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AvatarForm } from "@/v2/features/avatar-video/AvatarForm";

function baseProps() {
  return {
    imageUrl: null as string | null,
    audioUrl: null as string | null,
    isUploading: false,
    isPending: false,
    onSelectImage: vi.fn(),
    onSelectAudio: vi.fn(),
    onGenerate: vi.fn(),
  };
}

describe("AvatarForm", () => {
  it("disables submit until an image and script are present", async () => {
    const props = { ...baseProps(), imageUrl: null };
    const { rerender } = render(<AvatarForm {...props} />);

    const submit = screen.getByRole("button", { name: /generate avatar video/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/script/i), "Hello");
    // still disabled — no image yet
    expect(submit).toBeDisabled();

    rerender(<AvatarForm {...props} imageUrl="https://cdn/avatar.png" />);
    await userEvent.type(screen.getByLabelText(/script/i), "Hello again");
    expect(screen.getByRole("button", { name: /generate avatar video/i })).toBeEnabled();
  });

  it("submits the assembled text brief", async () => {
    const onGenerate = vi.fn();
    render(
      <AvatarForm {...baseProps()} imageUrl="https://cdn/avatar.png" onGenerate={onGenerate} />,
    );

    await userEvent.type(screen.getByLabelText(/script/i), "Welcome");
    await userEvent.click(screen.getByRole("button", { name: /generate avatar video/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        imageUrl: "https://cdn/avatar.png",
        useAudio: false,
        prompt: "Welcome",
        talkingStyle: "stable",
        resolution: "720p",
        aspectRatio: "16:9",
      }),
    );
  });

  it("calls onSelectImage when a portrait file is chosen", async () => {
    const onSelectImage = vi.fn();
    render(<AvatarForm {...baseProps()} onSelectImage={onSelectImage} />);

    const file = new File(["x"], "portrait.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText(/portrait photo/i), file);

    expect(onSelectImage).toHaveBeenCalledWith(file);
  });

  it("switches to an audio file field when the audio toggle is on", async () => {
    const onSelectAudio = vi.fn();
    render(<AvatarForm {...baseProps()} onSelectAudio={onSelectAudio} />);

    await userEvent.click(screen.getByLabelText(/use audio clip/i));
    expect(screen.queryByLabelText(/script/i)).not.toBeInTheDocument();

    const file = new File(["x"], "clip.mp3", { type: "audio/mpeg" });
    await userEvent.upload(screen.getByLabelText(/^audio clip/i), file);
    expect(onSelectAudio).toHaveBeenCalledWith(file);
  });

  it("submits an audio brief without a prompt", async () => {
    const onGenerate = vi.fn();
    render(
      <AvatarForm
        {...baseProps()}
        imageUrl="https://cdn/avatar.png"
        audioUrl="https://cdn/audio.mp3"
        onGenerate={onGenerate}
      />,
    );

    await userEvent.click(screen.getByLabelText(/use audio clip/i));
    await userEvent.click(screen.getByRole("button", { name: /generate avatar video/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({
        useAudio: true,
        audioUrl: "https://cdn/audio.mp3",
        voice: null,
      }),
    );
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<AvatarForm {...baseProps()} imageUrl="https://cdn/avatar.png" isPending />);
    expect(screen.getByRole("button", { name: /generating video/i })).toBeDisabled();
  });
});
