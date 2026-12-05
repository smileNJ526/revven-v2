/**
 * @file Tests: Hooks On Tap page — idle/loading/success/error orchestration.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the SERVICE (generateHooks). The hook, React Query, and
 * the presentational form/results all run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { Hook, HookInput } from "@/v2/features/hooks-on-tap/api";
import { renderWithProviders } from "@tests/v2/utils";
import { HooksOnTapPage } from "@/v2/pages/HooksOnTapPage";

const mockGenerateHooks = vi.hoisted(() => vi.fn<(input: HookInput) => Promise<Hook[]>>());

vi.mock("@/v2/features/hooks-on-tap/api", () => ({
  generateHooks: mockGenerateHooks,
}));

const hooks: Hook[] = [
  { text: "Stop drowning in email", type: "Pain", score: 9, ctrPotential: 12, explanation: "Speaks to overload." },
];

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/product or service/i), "AI assistant");
  await userEvent.type(screen.getByLabelText(/target audience/i), "founders");
  await userEvent.click(screen.getByRole("button", { name: /generate hooks/i }));
}

describe("HooksOnTapPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<HooksOnTapPage />);
    expect(screen.getByText(/generate hooks to see them here/i)).toBeInTheDocument();
  });

  it("renders generated hooks after a successful run", async () => {
    mockGenerateHooks.mockResolvedValue(hooks);
    renderWithProviders(<HooksOnTapPage />);

    await fillAndGenerate();

    expect(await screen.findByText("Stop drowning in email")).toBeInTheDocument();
    expect(mockGenerateHooks).toHaveBeenCalledWith(
      expect.objectContaining({ product: "AI assistant", audience: "founders" }),
    );
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mockGenerateHooks.mockRejectedValue(
      new ApiError("This feature requires Elite tier or higher", "tool_chat_error"),
    );
    renderWithProviders(<HooksOnTapPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/elite tier or higher/i)).toBeInTheDocument();
    expect(mockGenerateHooks).toHaveBeenCalledTimes(1);

    mockGenerateHooks.mockResolvedValue(hooks);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    await waitFor(() => {
      expect(mockGenerateHooks).toHaveBeenCalledTimes(2);
    });
    expect(await screen.findByText("Stop drowning in email")).toBeInTheDocument();
  });

  it("shows a loading state while generating", async () => {
    let resolve: (value: Hook[]) => void = () => undefined;
    mockGenerateHooks.mockReturnValue(
      new Promise<Hook[]>((res) => {
        resolve = res;
      }),
    );
    renderWithProviders(<HooksOnTapPage />);

    await fillAndGenerate();

    expect(await screen.findByTestId("hooks-loading")).toBeInTheDocument();

    resolve(hooks);
    expect(await screen.findByText("Stop drowning in email")).toBeInTheDocument();
  });
});
