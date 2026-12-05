/**
 * @file Tests (coloring-book-generator): the setup form — required-field gating,
 *   the assembled brief, custom-theme entry, photo uploads, and the LoRA picker.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks nothing and uses plain `render` — the
 * LoRA picker is fed entirely through props (the page owns the query).
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SetupStep, type SetupValues } from "@/v2/features/coloring-book-generator/SetupStep";
import type { TrainedLora } from "@/v2/features/coloring-book-generator/types";

const initial: SetupValues = {
  title: "",
  authorName: "",
  theme: "animals",
  size: "8.5x11",
  numPages: 15,
  generationMode: "automatic",
};

/** Renders SetupStep with sensible defaults; returns the onSubmit spy. */
function renderSetup(overrides: Partial<Parameters<typeof SetupStep>[0]> = {}): {
  onSubmit: ReturnType<typeof vi.fn>;
} {
  const onSubmit = vi.fn();
  render(
    <SetupStep
      initial={initial}
      loras={[]}
      lorasLoading={false}
      isBusy={false}
      onSubmit={onSubmit}
      {...overrides}
    />,
  );
  return { onSubmit };
}

describe("SetupStep", () => {
  it("disables submit until a title and author are provided", async () => {
    renderSetup();
    const submit = screen.getByRole("button", { name: /continue to cover/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const { onSubmit } = renderSetup();
    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    const [values, files] = onSubmit.mock.calls[0] as [SetupValues, File[]];
    expect(values).toMatchObject({
      title: "My Book",
      authorName: "Me",
      theme: "animals",
      size: "8.5x11",
      numPages: 15,
      generationMode: "automatic",
    });
    expect(files).toHaveLength(0);
  });

  it("captures a custom theme when 'Describe my own' is chosen", async () => {
    const { onSubmit } = renderSetup();
    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.click(screen.getByLabelText(/describe my own/i));
    await userEvent.type(screen.getByLabelText(/custom theme/i), "Cozy cottages");
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    const [values] = onSubmit.mock.calls[0] as [SetupValues, File[]];
    expect(values.theme).toBe("Cozy cottages");
  });

  it("lists selected reference photos and includes them on submit", async () => {
    const { onSubmit } = renderSetup();
    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");

    const file = new File(["x"], "photo.png", { type: "image/png" });
    await userEvent.upload(screen.getByLabelText(/reference photos/i), file);
    await waitFor(() => {
      expect(screen.getByText(/1 photo selected/i)).toBeInTheDocument();
    });

    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));
    const [, files] = onSubmit.mock.calls[0] as [SetupValues, File[]];
    expect(files).toHaveLength(1);
  });

  it("applies a chosen custom-style model to the brief", async () => {
    const loras: TrainedLora[] = [
      {
        id: "lora-1",
        name: "Storybook",
        triggerPhrase: "storybook style",
        loraUrl: "https://cdn.example/lora-1.safetensors",
        thumbnailUrl: null,
      },
    ];
    const { onSubmit } = renderSetup({ loras });
    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.selectOptions(
      screen.getByLabelText(/custom style/i),
      "https://cdn.example/lora-1.safetensors",
    );
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    const [values] = onSubmit.mock.calls[0] as [SetupValues, File[]];
    expect(values.loraUrl).toBe("https://cdn.example/lora-1.safetensors");
    expect(values.loraTriggerPhrase).toBe("storybook style");
  });

  it("shows a saving label and blocks submit while busy", () => {
    renderSetup({ initial: { ...initial, title: "My Book", authorName: "Me" }, isBusy: true });
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
  });
});
