/**
 * @file Tests: My Emails setup wizard — step navigation, competitor selection
 *   gating, save payload, success navigation, and error surfacing.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade, the CI hooks module (competitors query +
 * save mutation, supplied directly), react-router's useNavigate, and notify.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type {
  Competitor,
  ComparisonSettings,
  ComparisonSettingsInput,
} from "@/v2/features/competitor-intelligence/api";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import { renderWithProviders, makeAuthState } from "@tests/v2/utils";
import { MyEmailsSetupPage } from "@/v2/pages/MyEmailsSetupPage";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("react-router", async () => {
  const actual = await vi.importActual<typeof import("react-router")>("react-router");
  return { ...actual, useNavigate: () => navigate };
});

const auth = vi.hoisted(() => ({ useAuth: vi.fn() }));
vi.mock("@/shared/auth", () => ({ useAuth: auth.useAuth }));

const hooks = vi.hoisted(() => ({
  useCompetitors: vi.fn(),
  useSaveComparisonSettings: vi.fn(),
}));
vi.mock("@/v2/features/competitor-intelligence/useCompetitorIntelligence", () => hooks);

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), danger: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

type MutateOptions = {
  onSuccess?: (result: ComparisonSettings) => void;
  onError?: (error: unknown) => void;
};
type MutateFn = (input: ComparisonSettingsInput, options?: MutateOptions) => void;

interface QueryLike<T> {
  readonly data: T;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
  readonly refetch: () => void;
}

function query<T>(overrides: Partial<QueryLike<T>> & { data: T }): QueryLike<T> {
  return {
    isPending: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  };
}

interface MutationLike {
  readonly mutate: MutateFn;
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly error: unknown;
}

function mutation(overrides: Partial<MutationLike> = {}): MutationLike {
  return {
    mutate: vi.fn(),
    isPending: false,
    isError: false,
    error: null,
    ...overrides,
  };
}

function makeCompetitor(id: string, name: string): Competitor {
  return {
    id,
    name,
    industry: "SaaS",
    website: "",
    notes: "",
    monitoring_email: `${name}@kareorkers.resend.app`,
    is_active: true,
    total_emails: 8,
    avg_emails_per_week: 1,
    most_common_send_day: null,
    most_common_send_time: null,
    first_email_date: null,
    last_email_date: null,
    voice_prompt: null,
    voice_confidence_score: null,
    voice_last_updated: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

const competitors: readonly Competitor[] = [
  makeCompetitor("c1", "Acme"),
  makeCompetitor("c2", "Globex"),
];

describe("MyEmailsSetupPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.useAuth.mockReturnValue(makeAuthState());
    hooks.useCompetitors.mockReturnValue(query<readonly Competitor[]>({ data: competitors }));
    hooks.useSaveComparisonSettings.mockReturnValue(mutation());
  });

  it("starts on step 1 with the tracking-method choices", () => {
    renderWithProviders(<MyEmailsSetupPage />);
    expect(screen.getByText(/step 1 of 3/i)).toBeInTheDocument();
    expect(screen.getByText(/email forwarding/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/manual upload/i)).toBeInTheDocument();
  });

  it("advances through the steps with Continue/Back", async () => {
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/step 2 of 3/i)).toBeInTheDocument();
    expect(screen.getByText(/select competitors/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /back/i }));
    expect(screen.getByText(/step 1 of 3/i)).toBeInTheDocument();
  });

  it("keeps step-2 Continue disabled until at least two competitors are chosen", async () => {
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    const continueButton = screen.getByRole("button", { name: /continue/i });
    expect(continueButton).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/acme/i));
    expect(continueButton).toBeDisabled();

    await userEvent.click(screen.getByLabelText(/globex/i));
    expect(continueButton).toBeEnabled();
  });

  it("shows the no-competitors empty state", async () => {
    hooks.useCompetitors.mockReturnValue(query<readonly Competitor[]>({ data: [] }));
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByText(/no competitors yet/i)).toBeInTheDocument();
  });

  it("saves the settings and navigates on success", async () => {
    const mutate = vi.fn<MutateFn>((_input, options) => {
      options?.onSuccess?.({
        id: "s1",
        comparison_enabled: true,
        my_email_address: "",
        my_email_ingest_method: "forwarding",
        selected_competitor_ids: ["c1", "c2"],
      });
    });
    hooks.useSaveComparisonSettings.mockReturnValue(mutation({ mutate }));

    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(screen.getByLabelText(/acme/i));
    await userEvent.click(screen.getByLabelText(/globex/i));
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(screen.getByRole("button", { name: /^save$/i }));

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        comparisonEnabled: true,
        ingestMethod: "forwarding",
        selectedCompetitorIds: ["c1", "c2"],
      }),
      expect.anything(),
    );
    expect(navigate).toHaveBeenCalledWith(competitorIntelligencePaths.myEmails());
  });

  it("copies the forwarding address on step 3", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });

    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(screen.getByLabelText(/acme/i));
    await userEvent.click(screen.getByLabelText(/globex/i));
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(screen.getByRole("button", { name: /^copy$/i }));

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("@revven.app"));
    expect(await screen.findByRole("button", { name: /copied/i })).toBeInTheDocument();
  });

  it("shows an error with retry when competitors fail to load on step 2", async () => {
    const refetch = vi.fn();
    hooks.useCompetitors.mockReturnValue(
      query<readonly Competitor[]>({
        data: [],
        isError: true,
        error: new ApiError("competitors down"),
        refetch,
      }),
    );
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(screen.getByText(/competitors down/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(refetch).toHaveBeenCalled();
  });

  it("shows a loading state for competitors on step 2", async () => {
    hooks.useCompetitors.mockReturnValue(
      query<readonly Competitor[]>({ data: [], isPending: true }),
    );
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    expect(screen.getByTestId("setup-competitors-loading")).toBeInTheDocument();
  });

  it("surfaces a save error", async () => {
    hooks.useSaveComparisonSettings.mockReturnValue(
      mutation({ isError: true, error: new ApiError("save exploded") }),
    );
    renderWithProviders(<MyEmailsSetupPage />);
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));
    await userEvent.click(screen.getByLabelText(/acme/i));
    await userEvent.click(screen.getByLabelText(/globex/i));
    await userEvent.click(screen.getByRole("button", { name: /continue/i }));

    expect(screen.getByText(/save exploded/i)).toBeInTheDocument();
  });
});
