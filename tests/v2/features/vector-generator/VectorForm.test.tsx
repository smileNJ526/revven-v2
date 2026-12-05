/**
 * @file Tests (vector-generator): the brief form — prompt gating, palette
 *   management, and assembled submit payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: mocks only the side-effecting notify sibling;
 * everything else renders and is driven as a user would.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { VectorForm } from "@/v2/features/vector-generator/VectorForm";

const notifyDanger = vi.hoisted(() => vi.fn());

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: notifyDanger, info: vi.fn(), warning: vi.fn() },
}));

describe("VectorForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("disables submit until the prompt has at least 3 characters", async () => {
    render(<VectorForm isPending={false} onGenerate={vi.fn()} />);

    const submit = screen.getByRole("button", { name: /generate vector/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/prompt/i), "ab");
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/prompt/i), "c");
    expect(submit).toBeEnabled();
  });

  it("submits the assembled brief with defaults", async () => {
    const onGenerate = vi.fn();
    render(<VectorForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/prompt/i), "a cute panda");
    await userEvent.click(screen.getByRole("button", { name: /generate vector/i }));

    expect(onGenerate).toHaveBeenCalledTimes(1);
    expect(onGenerate).toHaveBeenCalledWith({
      prompt: "a cute panda",
      imageSize: "square_hd",
      colors: [],
      backgroundColor: null,
      safety: true,
    });
  });

  it("adds a preferred color and includes it in the payload", async () => {
    const onGenerate = vi.fn();
    render(<VectorForm isPending={false} onGenerate={onGenerate} />);

    const hexInput = screen.getByLabelText(/^hex color$/i);
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, "#ff0000");
    await userEvent.click(screen.getByRole("button", { name: /^add$/i }));

    expect(screen.getByText("#ff0000")).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/prompt/i), "a red star");
    await userEvent.click(screen.getByRole("button", { name: /generate vector/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ colors: [{ r: 255, g: 0, b: 0 }] }),
    );
  });

  it("rejects an invalid hex color with a notification", async () => {
    render(<VectorForm isPending={false} onGenerate={vi.fn()} />);

    const hexInput = screen.getByLabelText(/^hex color$/i);
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, "not-a-color");
    await userEvent.click(screen.getByRole("button", { name: /^add$/i }));

    expect(notifyDanger).toHaveBeenCalled();
  });

  it("removes a preferred color", async () => {
    render(<VectorForm isPending={false} onGenerate={vi.fn()} />);

    const hexInput = screen.getByLabelText(/^hex color$/i);
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, "#00ff00");
    await userEvent.click(screen.getByRole("button", { name: /^add$/i }));
    expect(screen.getByText("#00ff00")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /remove #00ff00/i }));
    expect(screen.queryByText("#00ff00")).not.toBeInTheDocument();
  });

  it("includes a background color when the toggle is on", async () => {
    const onGenerate = vi.fn();
    render(<VectorForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/prompt/i), "a blue wave");
    await userEvent.click(screen.getByLabelText(/set background color/i));

    const bgHex = screen.getByLabelText(/background hex color/i);
    await userEvent.clear(bgHex);
    await userEvent.type(bgHex, "#000000");
    await userEvent.click(screen.getByRole("button", { name: /generate vector/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ backgroundColor: { r: 0, g: 0, b: 0 } }),
    );
  });

  it("blocks submit and shows a pending label while generating", () => {
    render(<VectorForm isPending onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating vector/i })).toBeDisabled();
  });
});
