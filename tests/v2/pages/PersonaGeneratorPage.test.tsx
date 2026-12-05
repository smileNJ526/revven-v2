/**
 * @file Tests: Persona Generator page — idle/loading/success/error orchestration
 *   plus the auto-save and download side effects.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks one layer down: the auth facade + the SERVICE (generatePersona,
 * savePersonaProject). The hook, React Query, and presentational components all
 * run for real.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/v2/api/errors";
import type { PersonaInput, PersonaResult } from "@/v2/features/persona-generator/api";
import { PersonaGeneratorPage } from "@/v2/pages/PersonaGeneratorPage";
import { makeAuthState, renderWithProviders } from "@tests/v2/utils";

const mocks = vi.hoisted(() => ({
  generatePersona: vi.fn<
    (input: PersonaInput, personaNumber: number, previousPersonas?: string) => Promise<PersonaResult>
  >(),
  savePersonaProject: vi.fn<(...args: unknown[]) => Promise<void>>(),
  useAuth: vi.fn(),
  notifyWarning: vi.fn(),
  notifySuccess: vi.fn(),
  notifyDanger: vi.fn(),
}));

vi.mock("@/v2/features/persona-generator/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/v2/features/persona-generator/api")>();
  return {
    ...actual,
    generatePersona: mocks.generatePersona,
    savePersonaProject: mocks.savePersonaProject,
  };
});

vi.mock("@/shared/auth", () => ({
  useAuth: mocks.useAuth,
}));

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: {
    success: mocks.notifySuccess,
    info: vi.fn(),
    warning: mocks.notifyWarning,
    danger: mocks.notifyDanger,
  },
}));

function personaFor(number: number): PersonaResult {
  return { personas: `### PERSONA ${number.toString()}: Persona${number.toString()}\nDetails` };
}

async function fillAndGenerate(): Promise<void> {
  await userEvent.type(screen.getByLabelText(/industry/i), "SaaS");
  await userEvent.type(screen.getByLabelText(/product \/ service/i), "A CRM");
  await userEvent.click(screen.getByRole("button", { name: /generate personas/i }));
}

describe("PersonaGeneratorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.useAuth.mockReturnValue(makeAuthState({ user: null }));
  });

  it("shows the idle placeholder before any generation", () => {
    renderWithProviders(<PersonaGeneratorPage />);
    expect(screen.getByText(/your generated personas will appear here/i)).toBeInTheDocument();
  });

  it("renders every generated persona after a successful run", async () => {
    mocks.generatePersona.mockImplementation((_input, number) =>
      Promise.resolve(personaFor(number)),
    );
    renderWithProviders(<PersonaGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText("Persona1")).toBeInTheDocument();
    expect(await screen.findByText("Persona3")).toBeInTheDocument();
    expect(mocks.generatePersona).toHaveBeenCalledTimes(3);
    expect(mocks.notifySuccess).toHaveBeenCalled();
  });

  it("auto-saves for a signed-in user", async () => {
    mocks.useAuth.mockReturnValue(makeAuthState());
    mocks.generatePersona.mockImplementation((_input, number) =>
      Promise.resolve(personaFor(number)),
    );
    mocks.savePersonaProject.mockResolvedValue();
    renderWithProviders(<PersonaGeneratorPage />);

    await fillAndGenerate();

    await waitFor(() => {
      expect(mocks.savePersonaProject).toHaveBeenCalledTimes(1);
    });
    expect(mocks.savePersonaProject).toHaveBeenCalledWith(
      "test-user-id",
      expect.objectContaining({ industry: "SaaS" }),
      expect.stringContaining("Persona1"),
    );
  });

  it("warns but keeps content when auto-save fails", async () => {
    mocks.useAuth.mockReturnValue(makeAuthState());
    mocks.generatePersona.mockImplementation((_input, number) =>
      Promise.resolve(personaFor(number)),
    );
    mocks.savePersonaProject.mockRejectedValue(new ApiError("save failed"));
    renderWithProviders(<PersonaGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText("Persona1")).toBeInTheDocument();
    await waitFor(() => {
      expect(mocks.notifyWarning).toHaveBeenCalled();
    });
  });

  it("surfaces a clear error message and retries on demand", async () => {
    mocks.generatePersona.mockRejectedValue(
      new ApiError("Rate limit reached. Please wait a moment.", "generate_personas_error"),
    );
    renderWithProviders(<PersonaGeneratorPage />);

    await fillAndGenerate();

    expect(await screen.findByText(/rate limit reached/i)).toBeInTheDocument();

    mocks.generatePersona.mockImplementation((_input, number) =>
      Promise.resolve(personaFor(number)),
    );
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));

    expect(await screen.findByText("Persona1")).toBeInTheDocument();
  });
});
