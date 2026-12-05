/**
 * @file Tests: Landing Page Studio ExportPanel (buildHtml + download/copy).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * The panel's download/copy actions are self-contained client-side effects, so
 * the object-URL and clipboard APIs are stubbed and `notify` is mocked.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExportPanel } from "@/v2/features/landing-page-studio/ExportPanel";
import type { BrandSettings, GeneratedCopy } from "@/v2/features/landing-page-studio/api";
import { buildHtml } from "@/v2/features/landing-page-studio/exportHtml";

const notify = vi.hoisted(() => ({
  success: vi.fn(),
  danger: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("@/v2/components/notifications/notify", () => ({ notify }));

const createObjectURL = vi.fn(() => "blob:mock");
const writeText = vi.fn(() => Promise.resolve());

const BRAND: BrandSettings = {
  primaryColor: "#111111",
  secondaryColor: "#f59e0b",
  fontStyle: "Modern Sans",
  layoutDensity: "Balanced",
  ctaButtonStyle: "rounded",
};

const COPY: GeneratedCopy = {
  hero: { headline: "Grow Faster", subheadline: "All-in-one platform", ctaText: "Start now" },
  benefits: {
    headline: "Why teams choose us",
    items: [{ title: "Fast setup", description: "Live in minutes" }],
  },
  socialProof: {
    headline: "Loved by teams",
    testimonials: [{ quote: "Superb", name: "Sam", title: "CEO" }],
  },
  features: { headline: "Features", items: [{ title: "Open API", description: "Automate anything" }] },
  faq: { headline: "FAQ", items: [{ question: "Is there a trial?", answer: "Yes, 14 days" }] },
  finalCta: { headline: "Ready to grow?", urgencyText: "Limited offer", ctaText: "Get started" },
};

beforeEach(() => {
  vi.clearAllMocks();
  Object.defineProperty(URL, "createObjectURL", {
    value: createObjectURL,
    configurable: true,
    writable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    value: vi.fn(),
    configurable: true,
    writable: true,
  });
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
});

describe("buildHtml", () => {
  it("produces a standalone document with the business name and section copy", () => {
    const html = buildHtml(COPY, BRAND, "Acme Co");
    expect(typeof html).toBe("string");
    expect(html).toContain("Grow Faster");
    expect(html).toContain("Why teams choose us");
    expect(html).toContain("Acme Co");
  });

  it("HTML-escapes dynamic text to prevent injection", () => {
    const html = buildHtml(
      { hero: { headline: "<script>alert(1)</script>", subheadline: "", ctaText: "Go" } },
      BRAND,
      "Acme",
    );
    expect(html).not.toContain("<script>alert(1)</script>");
  });

  it("embeds a lead-capture form wired to the placeholder handler", () => {
    const html = buildHtml(COPY, BRAND, "Acme Co");
    expect(html).toContain('action="YOUR_FORM_HANDLER_URL_HERE"');
    expect(html).toMatch(/method="post"/i);
    expect(html).toContain('name="email"');
    expect(html).toContain('name="first_name"');
  });
});

describe("ExportPanel", () => {
  it("shows an empty state until copy exists", () => {
    render(<ExportPanel generatedCopy={undefined} brandSettings={BRAND} businessName="Acme" />);
    expect(screen.getByText(/generate your copy first/i)).toBeInTheDocument();
  });

  it("downloads a standalone HTML file", async () => {
    render(<ExportPanel generatedCopy={COPY} brandSettings={BRAND} businessName="Acme Co" />);
    await userEvent.click(screen.getByRole("button", { name: /download html/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenCalledWith("HTML file downloaded");
  });

  it("copies the HTML to the clipboard", async () => {
    render(<ExportPanel generatedCopy={COPY} brandSettings={BRAND} businessName="Acme Co" />);
    await userEvent.click(screen.getByRole("button", { name: /copy html/i }));
    await waitFor(() => {
      expect(notify.success).toHaveBeenCalledWith("HTML copied to clipboard");
    });
    expect(writeText).toHaveBeenCalledTimes(1);
  });
});
