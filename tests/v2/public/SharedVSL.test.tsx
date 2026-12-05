/**
 * @file Tests (public page): `/vsl/:slug` — full script, section breakdown, and
 *   the empty-script state.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature hooks; the real `extractVslSections` parses the script.
 */
import { screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import SharedVSL from "@/v2/public/SharedVSL";
import type { SharedVsl as SharedVslRow } from "@/v2/features/share/api";

const hooks = vi.hoisted(() => ({ useSharedVsl: vi.fn(), useAffiliateReferrer: vi.fn() }));
vi.mock("@/v2/features/share/useShare", () => hooks);

const SCRIPT = [
  "SECTION 1: HOOK",
  "",
  "Hook body marker.",
  "",
  "SECTION 2: PROBLEM",
  "",
  "Problem body marker.",
].join("\n");

const vslFull: SharedVslRow = {
  id: "vsl1",
  project_name: "Launch VSL",
  product_name: "Widget",
  generated_script: SCRIPT,
  tone: "bold",
  user_id: "owner-1",
};

const vslNoSections: SharedVslRow = {
  ...vslFull,
  generated_script: "Just a plain script with no markers.",
  tone: null,
};

const vslEmpty: SharedVslRow = { ...vslFull, generated_script: null };

function renderPage(): ReturnType<typeof renderWithProviders> {
  return renderWithProviders(
    <HelmetProvider>
      <Routes>
        <Route path="/vsl/:slug" element={<SharedVSL />} />
      </Routes>
    </HelmetProvider>,
    { route: "/vsl/demo" },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.useAffiliateReferrer.mockReturnValue(null);
});

describe("SharedVSL page", () => {
  it("shows the loading frame", () => {
    hooks.useSharedVsl.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows the not-found frame", () => {
    hooks.useSharedVsl.mockReturnValue({ data: null, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "VSL script not found" })).toBeInTheDocument();
  });

  it("renders the script, tone, and section breakdown", () => {
    hooks.useSharedVsl.mockReturnValue({ data: vslFull, isLoading: false });
    const { container } = renderPage();
    expect(screen.getByRole("heading", { name: "Launch VSL" })).toBeInTheDocument();
    expect(screen.getByText("Widget")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "VSL script" })).toBeInTheDocument();
    expect(screen.getByText("Tone: bold")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Section breakdown" })).toBeInTheDocument();
    expect(screen.getByText("Hook")).toBeInTheDocument();
    expect(screen.getByText("Problem Agitation")).toBeInTheDocument();
    expect(container.querySelector("pre")?.textContent).toContain("Hook body marker.");
  });

  it("renders a script without parseable sections and no tone", () => {
    hooks.useSharedVsl.mockReturnValue({ data: vslNoSections, isLoading: false });
    const { container } = renderPage();
    expect(screen.getByRole("heading", { name: "VSL script" })).toBeInTheDocument();
    expect(screen.queryByText(/^Tone:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Section breakdown" })).not.toBeInTheDocument();
    expect(container.querySelector("pre")?.textContent).toContain("plain script");
  });

  it("shows the empty state when there is no script", () => {
    hooks.useSharedVsl.mockReturnValue({ data: vslEmpty, isLoading: false });
    renderPage();
    expect(
      screen.getByText("No script has been generated for this project yet."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "VSL script" })).not.toBeInTheDocument();
  });
});
