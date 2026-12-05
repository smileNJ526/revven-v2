/**
 * @file Tests (suno-studio): the brief form — prompt gating, mode switching,
 *   and assembled submit payloads.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing; renders and is driven as a user
 * would. Mode is controlled by the parent, so the harness holds it in state.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState, type ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { SunoForm, type SunoFormProps, type SunoMode } from "@/v2/features/suno-studio/SunoForm";

function Harness(props: Omit<SunoFormProps, "mode" | "onModeChange">): ReactElement {
  const [mode, setMode] = useState<SunoMode>("music");
  return <SunoForm {...props} mode={mode} onModeChange={setMode} />;
}

describe("SunoForm", () => {
  it("disables submit until the music prompt has at least 3 characters", async () => {
    render(<Harness isPending={false} onGenerateMusic={vi.fn()} onGenerateLyrics={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate music/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/music description/i), "ab");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/music description/i), "c");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled music brief with defaults", async () => {
    const onGenerateMusic = vi.fn();
    render(
      <Harness isPending={false} onGenerateMusic={onGenerateMusic} onGenerateLyrics={vi.fn()} />,
    );

    await userEvent.type(screen.getByLabelText(/music description/i), "a jazz track");
    await userEvent.click(screen.getByRole("button", { name: /generate music/i }));

    expect(onGenerateMusic).toHaveBeenCalledTimes(1);
    expect(onGenerateMusic).toHaveBeenCalledWith({
      prompt: "a jazz track",
      customMode: false,
      instrumental: false,
      lyrics: "",
      style: "",
      title: "",
    });
  });

  it("requires lyrics and style in custom mode", async () => {
    const onGenerateMusic = vi.fn();
    render(
      <Harness isPending={false} onGenerateMusic={onGenerateMusic} onGenerateLyrics={vi.fn()} />,
    );

    await userEvent.type(screen.getByLabelText(/music description/i), "a jazz track");
    await userEvent.click(screen.getByRole("checkbox", { name: /custom mode/i }));

    const submit = screen.getByRole("button", { name: /generate music/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/^lyrics \*/i), "verse one hi");
    await userEvent.type(screen.getByLabelText(/^style \*/i), "jazz");
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    expect(onGenerateMusic).toHaveBeenCalledWith(
      expect.objectContaining({ customMode: true, lyrics: "verse one hi", style: "jazz" }),
    );
  });

  it("switches to lyrics mode and submits a lyrics brief", async () => {
    const onGenerateLyrics = vi.fn();
    render(
      <Harness isPending={false} onGenerateMusic={vi.fn()} onGenerateLyrics={onGenerateLyrics} />,
    );

    await userEvent.click(screen.getByRole("tab", { name: /lyrics/i }));

    const submit = screen.getByRole("button", { name: /generate lyrics/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/lyrics description/i), "a love song");
    expect(submit).toBeEnabled();

    await userEvent.click(submit);
    expect(onGenerateLyrics).toHaveBeenCalledWith({ prompt: "a love song" });
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<Harness isPending onGenerateMusic={vi.fn()} onGenerateLyrics={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating music/i })).toBeDisabled();
  });
});
