/**
 * @file Tests (share): the public showcase frame — SEO, optional hero, internal
 *   vs external CTA, and the theme toggle.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks `next-themes` so both toggle directions are deterministic.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router";
import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShareLayout } from "@/v2/features/share/ShareLayout";

const themeState = vi.hoisted(() => ({
  resolvedTheme: "light" as string | undefined,
  setTheme: vi.fn(),
}));
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: themeState.resolvedTheme, setTheme: themeState.setTheme }),
}));

function renderLayout(ui: ReactNode): void {
  render(
    <HelmetProvider>
      <MemoryRouter>{ui}</MemoryRouter>
    </HelmetProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  themeState.resolvedTheme = "light";
});

describe("ShareLayout", () => {
  it("renders the wordmark and children with no optional sections", () => {
    renderLayout(
      <ShareLayout>
        <p>Body content</p>
      </ShareLayout>,
    );
    expect(screen.getAllByRole("link", { name: /revven/i }).length).toBeGreaterThan(0);
    expect(screen.getByText("Body content")).toBeInTheDocument();
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("sets document metadata from the seo prop", async () => {
    renderLayout(
      <ShareLayout seo={{ title: "My Shared Thing", description: "A description", image: "https://img/x.png" }}>
        <p>x</p>
      </ShareLayout>,
    );
    await waitFor(() => {
      expect(document.title).toBe("My Shared Thing");
    });
    expect(document.querySelector('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://img/x.png",
    );
    expect(document.querySelector('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
  });

  it("renders the hero with kicker, title, subtitle, and actions", () => {
    renderLayout(
      <ShareLayout
        hero={{
          kicker: "Shared prompt",
          icon: Sparkles,
          title: "Hero Title",
          subtitle: "Hero subtitle",
          actions: (
            <button type="button">Do it</button>
          ),
        }}
      >
        <p>x</p>
      </ShareLayout>,
    );
    expect(screen.getByRole("heading", { name: "Hero Title" })).toBeInTheDocument();
    expect(screen.getByText("Shared prompt")).toBeInTheDocument();
    expect(screen.getByText("Hero subtitle")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Do it" })).toBeInTheDocument();
  });

  it("renders an internal CTA as a plain link", () => {
    renderLayout(
      <ShareLayout cta={{ title: "Make yours", description: "d", href: "/signup" }}>
        <p>x</p>
      </ShareLayout>,
    );
    const link = screen.getByRole("link", { name: /get started free/i });
    expect(link).toHaveAttribute("href", "/signup");
    expect(link).not.toHaveAttribute("target");
  });

  it("opens an external CTA in a new tab", () => {
    renderLayout(
      <ShareLayout
        cta={{ title: "Make yours", description: "d", href: "https://aff/ref", buttonLabel: "Start now" }}
      >
        <p>x</p>
      </ShareLayout>,
    );
    const link = screen.getByRole("link", { name: "Start now" });
    expect(link).toHaveAttribute("href", "https://aff/ref");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("neutralizes a dangerous CTA href by falling back to a safe link", () => {
    renderLayout(
      <ShareLayout cta={{ title: "Make yours", description: "d", href: "javascript:alert(1)" }}>
        <p>x</p>
      </ShareLayout>,
    );
    const link = screen.getByRole("link", { name: /get started free/i });
    expect(link).toHaveAttribute("href", "/");
    expect(link).not.toHaveAttribute("target");
  });

  it("toggles from light to dark", () => {
    themeState.resolvedTheme = "light";
    renderLayout(
      <ShareLayout>
        <p>x</p>
      </ShareLayout>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(themeState.setTheme).toHaveBeenCalledWith("dark");
  });

  it("toggles from dark to light", () => {
    themeState.resolvedTheme = "dark";
    renderLayout(
      <ShareLayout>
        <p>x</p>
      </ShareLayout>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(themeState.setTheme).toHaveBeenCalledWith("light");
  });
});
