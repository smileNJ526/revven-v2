/**
 * @file Tests (competitor-intelligence): the voice panel — the <5-email empty
 *   state, the generated state, and the generate/copy/download callbacks.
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
import { VoicePanel } from "@/v2/features/competitor-intelligence/VoicePanel";

interface Overrides {
  readonly voicePrompt?: string | null;
  readonly emailCount?: number;
  readonly isGenerating?: boolean;
  readonly onGenerate?: () => void;
  readonly onCopy?: (p: string) => void;
  readonly onDownload?: (p: string) => void;
}

function renderPanel(overrides: Overrides = {}): void {
  render(
    <VoicePanel
      competitorName="Acme Corp"
      voicePrompt={overrides.voicePrompt ?? null}
      confidenceScore={80}
      emailCount={overrides.emailCount ?? 10}
      isGenerating={overrides.isGenerating ?? false}
      onGenerate={overrides.onGenerate ?? vi.fn()}
      onCopy={overrides.onCopy ?? vi.fn()}
      onDownload={overrides.onDownload ?? vi.fn()}
    />,
  );
}

describe("VoicePanel", () => {
  it("shows the too-few-emails empty state with a disabled button", () => {
    renderPanel({ emailCount: 2 });
    expect(screen.getByText(/need 3 more analyzed emails/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /generate voice profile/i })).toBeDisabled();
  });

  it("enables generation when enough emails exist", async () => {
    const onGenerate = vi.fn();
    renderPanel({ emailCount: 8, onGenerate });
    await userEvent.click(screen.getByRole("button", { name: /generate voice profile/i }));
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });

  it("renders the prompt and fires copy/download/regenerate", async () => {
    const onCopy = vi.fn();
    const onDownload = vi.fn();
    const onGenerate = vi.fn();
    renderPanel({ voicePrompt: "Write like Acme.", onCopy, onDownload, onGenerate });
    expect(screen.getByText("Write like Acme.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /copy prompt/i }));
    await userEvent.click(screen.getByRole("button", { name: /download/i }));
    await userEvent.click(screen.getByRole("button", { name: /regenerate voice profile/i }));
    expect(onCopy).toHaveBeenCalledWith("Write like Acme.");
    expect(onDownload).toHaveBeenCalledWith("Write like Acme.");
    expect(onGenerate).toHaveBeenCalledTimes(1);
  });
});
