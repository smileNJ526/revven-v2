/**
 * @file Tests (pages): the Coloring Book Generator wizard composition — the
 *   create→cover hand-off, the sign-in guard, and resume-from-`?project=<id>`.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks exactly one layer down: the feature service (`./api`, reached by the
 * hooks), `@/shared/auth` (session), and the notifications facade. The DB-backed
 * generation loop and PDF export are covered by the slice's own unit tests; here
 * we assert the page's orchestration and phase transitions.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ColoringBookGeneratorPage } from "@/v2/pages/ColoringBookGeneratorPage";
import { makeAuthState, renderWithProviders, type AuthStateFixture } from "@tests/v2/utils";

const authMock = vi.hoisted(() => ({
  current: {
    user: null,
    session: null,
    loading: false,
    signOut: () => Promise.resolve(),
  } as AuthStateFixture,
}));
vi.mock("@/shared/auth", () => ({ useAuth: () => authMock.current }));

const notifyMock = vi.hoisted(() => ({ success: vi.fn(), danger: vi.fn() }));
vi.mock("@/v2/components/notifications/notify", () => ({ notify: notifyMock }));

const api = vi.hoisted(() => ({
  fetchColoringBookProject: vi.fn(),
  listCompletedLoras: vi.fn(),
  generateColoringPage: vi.fn(),
  convertImageToColoringPage: vi.fn(),
  generateColoringBookCover: vi.fn(),
  exportColoringBookPdf: vi.fn(),
  createColoringBookProject: vi.fn(),
  updateColoringBookProject: vi.fn(),
}));
vi.mock("@/v2/features/coloring-book-generator/api", () => api);

function resumeRow(pages: { pageNumber: number; imageUrl: string }[], coverUrl?: string) {
  return {
    id: "p1",
    title: "Saved Book",
    authorName: "Author",
    theme: "animals",
    size: "8.5x11",
    numPages: pages.length > 0 ? pages.length : 15,
    generationMode: "automatic",
    loraUrl: undefined,
    loraTriggerPhrase: undefined,
    bookCoverUrl: coverUrl,
    pages,
    status: "preview",
  };
}

/** Surfaces the router's current query string so tests can assert URL changes. */
function LocationProbe(): ReactElement {
  const location = useLocation();
  return <div data-testid="location-search">{location.search}</div>;
}

beforeEach(() => {
  vi.clearAllMocks();
  authMock.current = makeAuthState();
  api.listCompletedLoras.mockResolvedValue([]);
  api.createColoringBookProject.mockResolvedValue("new-id");
  api.generateColoringBookCover.mockResolvedValue("https://cdn/cover.png");
  api.updateColoringBookProject.mockResolvedValue(undefined);
  api.fetchColoringBookProject.mockResolvedValue(resumeRow([]));
});

describe("ColoringBookGeneratorPage", () => {
  it("renders the tool header and opens on the setup step", () => {
    renderWithProviders(<ColoringBookGeneratorPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: /coloring book generator/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/book title/i)).toBeInTheDocument();
  });

  it("creates the project on submit and advances to an auto-generated cover", async () => {
    renderWithProviders(<ColoringBookGeneratorPage />);

    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    expect(await screen.findByText("Cover art")).toBeInTheDocument();
    expect(api.createColoringBookProject).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "My Book",
        authorName: "Me",
        theme: "animals",
        numPages: 15,
        size: "8.5x11",
        generationMode: "automatic",
        status: "cover",
      }),
      "test-user-id",
    );
    await waitFor(() => {
      expect(api.generateColoringBookCover).toHaveBeenCalled();
    });
  });

  it("persists the new project id into the URL so the draft survives a reload", async () => {
    renderWithProviders(
      <>
        <ColoringBookGeneratorPage />
        <LocationProbe />
      </>,
    );

    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    // The create resolves to "new-id"; the page must write it into the URL so a
    // refresh / deep link can resume the autosaved draft instead of dead-ending.
    await waitFor(() => {
      expect(screen.getByTestId("location-search")).toHaveTextContent("project=new-id");
    });
    // And it must stay on the wizard cover step, not bounce into the resume loader.
    expect(await screen.findByText("Cover art")).toBeInTheDocument();
    expect(screen.queryByText(/loading your project/i)).not.toBeInTheDocument();
  });

  it("blocks submit and prompts sign-in when signed out", async () => {
    authMock.current = makeAuthState({ user: null });
    renderWithProviders(<ColoringBookGeneratorPage />);

    await userEvent.type(screen.getByLabelText(/book title/i), "My Book");
    await userEvent.type(screen.getByLabelText(/author name/i), "Me");
    await userEvent.click(screen.getByRole("button", { name: /continue to cover/i }));

    expect(notifyMock.danger).toHaveBeenCalledWith("Please sign in to continue.");
    expect(api.createColoringBookProject).not.toHaveBeenCalled();
    expect(screen.queryByText("Cover art")).not.toBeInTheDocument();
  });

  it("resumes a saved project with pages straight into preview", async () => {
    api.fetchColoringBookProject.mockResolvedValue(
      resumeRow([
        { pageNumber: 1, imageUrl: "https://cdn/p1" },
        { pageNumber: 2, imageUrl: "https://cdn/p2" },
      ]),
    );
    renderWithProviders(<ColoringBookGeneratorPage />, { route: "/?project=p1" });

    expect(
      await screen.findByRole("button", { name: /view page 1 full screen/i }),
    ).toBeInTheDocument();
    expect(api.fetchColoringBookProject).toHaveBeenCalledWith("p1");
    expect(screen.queryByLabelText(/book title/i)).not.toBeInTheDocument();
  });

  it("resumes a cover-only project onto the cover step without regenerating", async () => {
    api.fetchColoringBookProject.mockResolvedValue(resumeRow([], "https://cdn/saved-cover.png"));
    renderWithProviders(<ColoringBookGeneratorPage />, { route: "/?project=p1" });

    expect(await screen.findByText("Cover art")).toBeInTheDocument();
    expect(screen.getByAltText(/generated book cover/i)).toBeInTheDocument();
    expect(api.generateColoringBookCover).not.toHaveBeenCalled();
  });

  it("locks step navigation while an automatic run is in flight", async () => {
    // Resume onto the cover step (cover present, so no auto-regeneration), advance
    // to the generate step, then start a run whose page generation never settles.
    api.fetchColoringBookProject.mockResolvedValue(resumeRow([], "https://cdn/saved-cover.png"));
    api.generateColoringPage.mockReturnValue(
      new Promise<never>(() => {
        /* stays pending to hold the run in flight */
      }),
    );
    renderWithProviders(<ColoringBookGeneratorPage />, { route: "/?project=p1" });

    await userEvent.click(await screen.findByRole("button", { name: /continue to pages/i }));

    // On the generate step the rail is interactive: earlier steps are clickable.
    expect(screen.getByRole("button", { name: /go to cover/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /generate 15 pages/i }));
    expect(await screen.findByText(/generating page 1 of 15/i)).toBeInTheDocument();

    // Locked: the rail exposes no clickable steps and Back is disabled, so the
    // generation loop can't be abandoned mid-run.
    expect(screen.queryByRole("button", { name: /go to cover/i })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^back$/i })).toBeDisabled();
  });
});
