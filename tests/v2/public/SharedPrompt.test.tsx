/**
 * @file Tests (public page): `/share/:slug` shared-prompt composition root.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, @tests/*, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the feature hooks one layer down; the ShareLayout frame renders for real.
 */
import { screen } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { Route, Routes } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import SharedPrompt from "@/v2/public/SharedPrompt";
import type { SharedPrompt as SharedPromptRow } from "@/v2/features/share/api";

const hooks = vi.hoisted(() => ({ useSharedPrompt: vi.fn(), useAffiliateReferrer: vi.fn() }));
vi.mock("@/v2/features/share/useShare", () => hooks);

const promptFull: SharedPromptRow = {
  id: "p1",
  title: "My Prompt",
  category: "coding",
  complexity_level: "advanced",
  image_url: "http://img/p.png",
  original_prompt: "Original text",
  enhanced_prompt: "Enhanced text",
  usage_notes: "Some usage notes",
  user_id: "owner-1",
  techniques_used: ["Chain of Thought", "Few-shot"],
};

const promptMinimal: SharedPromptRow = {
  ...promptFull,
  title: null,
  category: null,
  complexity_level: null,
  image_url: null,
  usage_notes: null,
  techniques_used: [],
};

function renderPage(): void {
  renderWithProviders(
    <HelmetProvider>
      <Routes>
        <Route path="/share/:slug" element={<SharedPrompt />} />
      </Routes>
    </HelmetProvider>,
    { route: "/share/demo" },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  hooks.useAffiliateReferrer.mockReturnValue(null);
});

describe("SharedPrompt page", () => {
  it("shows the loading frame", () => {
    hooks.useSharedPrompt.mockReturnValue({ data: undefined, isLoading: true });
    renderPage();
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("shows the not-found frame", () => {
    hooks.useSharedPrompt.mockReturnValue({ data: null, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "Prompt not found" })).toBeInTheDocument();
  });

  it("renders the full prompt with techniques, notes, image, and an internal CTA", () => {
    hooks.useSharedPrompt.mockReturnValue({ data: promptFull, isLoading: false });
    renderPage();
    expect(screen.getByRole("heading", { name: "My Prompt" })).toBeInTheDocument();
    expect(screen.getByText("Original text")).toBeInTheDocument();
    expect(screen.getByText("Enhanced text")).toBeInTheDocument();
    expect(screen.getByText("advanced")).toBeInTheDocument();
    expect(screen.getByAltText("Prompt reference")).toBeInTheDocument();
    expect(screen.getByText("Chain of Thought")).toBeInTheDocument();
    expect(screen.getByText("Some usage notes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /get started free/i })).toHaveAttribute("href", "/");
  });

  it("hides optional sections and uses the affiliate CTA when present", () => {
    hooks.useSharedPrompt.mockReturnValue({ data: promptMinimal, isLoading: false });
    hooks.useAffiliateReferrer.mockReturnValue("https://aff/ref");
    renderPage();
    expect(screen.getByRole("heading", { name: "Shared prompt" })).toBeInTheDocument();
    expect(screen.queryByText("Techniques used")).not.toBeInTheDocument();
    expect(screen.queryByText("Usage notes")).not.toBeInTheDocument();
    expect(screen.queryByAltText("Prompt reference")).not.toBeInTheDocument();
    const cta = screen.getByRole("link", { name: /get started free/i });
    expect(cta).toHaveAttribute("href", "https://aff/ref");
    expect(cta).toHaveAttribute("target", "_blank");
  });
});
