/**
 * @file Tests (competitor-intelligence): the add/edit competitor dialog.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature HOOKS one layer down so the dialog's form/validation runs
 * for real. Covers closed rendering, add + edit submit, validation, error
 * surfacing, and the monitoring-email preview.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import { CompetitorFormDialog } from "@/v2/features/competitor-intelligence/CompetitorFormDialog";
import { makeCompetitor } from "./fixtures";

const hooks = vi.hoisted(() => ({
  createMutate: vi.fn(),
  createReset: vi.fn(),
  updateMutate: vi.fn(),
  updateReset: vi.fn(),
  createState: {
    isPending: false,
    isError: false,
    error: null as unknown,
  },
  updateState: {
    isPending: false,
    isError: false,
    error: null as unknown,
  },
}));

vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => ({
  useCreateCompetitor: () => ({
    mutate: hooks.createMutate,
    reset: hooks.createReset,
    isPending: hooks.createState.isPending,
    isError: hooks.createState.isError,
    error: hooks.createState.error,
  }),
  useUpdateCompetitor: () => ({
    mutate: hooks.updateMutate,
    reset: hooks.updateReset,
    isPending: hooks.updateState.isPending,
    isError: hooks.updateState.isError,
    error: hooks.updateState.error,
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  hooks.createState = { isPending: false, isError: false, error: null };
  hooks.updateState = { isPending: false, isError: false, error: null };
});

describe("CompetitorFormDialog", () => {
  it("renders nothing when closed", () => {
    const { container } = render(
      <CompetitorFormDialog isOpen={false} userId="u1" onClose={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows a monitoring-email preview as you type a name (add mode)", async () => {
    render(<CompetitorFormDialog isOpen userId="u1" onClose={vi.fn()} />);
    await userEvent.type(screen.getByLabelText(/competitor name/i), "Acme");
    expect(screen.getByText(/kareorkers\.resend\.app/)).toBeInTheDocument();
  });

  it("validates the required name", async () => {
    render(<CompetitorFormDialog isOpen userId="u1" onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: /add competitor/i }));
    expect(screen.getByText(/name is required/i)).toBeInTheDocument();
    expect(hooks.createMutate).not.toHaveBeenCalled();
  });

  it("creates a competitor and closes on success", async () => {
    hooks.createMutate.mockImplementation(
      (_input: unknown, options: { onSuccess: () => void }) => {
        options.onSuccess();
      },
    );
    const onClose = vi.fn();
    const onSuccess = vi.fn();
    render(
      <CompetitorFormDialog isOpen userId="u1" onClose={onClose} onSuccess={onSuccess} />,
    );

    await userEvent.type(screen.getByLabelText(/competitor name/i), "Acme Co");
    await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
    await userEvent.click(screen.getByRole("button", { name: /add competitor/i }));

    expect(hooks.createMutate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Acme Co", industry: "SaaS" }),
      expect.anything(),
    );
    expect(onSuccess).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it("edits an existing competitor with its id", async () => {
    hooks.updateMutate.mockImplementation(
      (_args: unknown, options: { onSuccess: () => void }) => {
        options.onSuccess();
      },
    );
    const competitor = makeCompetitor({ id: "c9", name: "Old Name" });
    const onClose = vi.fn();
    render(
      <CompetitorFormDialog isOpen userId="u1" competitor={competitor} onClose={onClose} />,
    );

    const nameInput = screen.getByLabelText(/competitor name/i);
    expect(nameInput).toHaveValue("Old Name");
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "New Name");
    await userEvent.click(screen.getByRole("button", { name: /^update$/i }));

    expect(hooks.updateMutate).toHaveBeenCalled();
    const args = hooks.updateMutate.mock.calls[0]?.[0] as {
      id: string;
      input: { name: string };
    };
    expect(args.id).toBe("c9");
    expect(args.input.name).toBe("New Name");
    expect(onClose).toHaveBeenCalled();
  });

  it("shows the existing monitoring email in edit mode", () => {
    const competitor = makeCompetitor({ monitoring_email: "fixed@kareorkers.resend.app" });
    render(<CompetitorFormDialog isOpen userId="u1" competitor={competitor} onClose={vi.fn()} />);
    expect(screen.getByText("fixed@kareorkers.resend.app")).toBeInTheDocument();
  });

  it("surfaces a real create error", () => {
    hooks.createState = {
      isPending: false,
      isError: true,
      error: new ApiError("Name already exists.", "conflict"),
    };
    render(<CompetitorFormDialog isOpen userId="u1" onClose={vi.fn()} />);
    expect(screen.getByText(/name already exists/i)).toBeInTheDocument();
  });

  it("closes via the cancel button", async () => {
    const onClose = vi.fn();
    render(<CompetitorFormDialog isOpen userId="u1" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onClose).toHaveBeenCalled();
  });
});
