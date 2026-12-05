/**
 * @file Tests (competitor-intelligence): EmailBodyView — HTML/text toggle and
 *   the SECURITY-CRITICAL DOMPurify sanitization of competitor HTML.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; DOMPurify runs for real so
 * the sanitization assertions are meaningful.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { EmailBodyView } from "@/v2/features/competitor-intelligence/EmailBodyView";

describe("EmailBodyView", () => {
  it("renders sanitized HTML by default when html_body is present", () => {
    render(<EmailBodyView htmlBody="<p>Hello <strong>world</strong></p>" plainTextBody="Hello world" />);
    const body = screen.getByTestId("email-html-body");
    expect(body.innerHTML).toContain("Hello");
    expect(body.querySelector("strong")).not.toBeNull();
  });

  it("strips <script> tags from competitor-controlled HTML", () => {
    render(
      <EmailBodyView
        htmlBody={'<p>ok</p><script>window.__pwned = true;</script>'}
        plainTextBody="ok"
      />,
    );
    const body = screen.getByTestId("email-html-body");
    expect(body.querySelector("script")).toBeNull();
    expect(body.innerHTML.toLowerCase()).not.toContain("<script");
  });

  it("strips dangerous onerror attributes from injected elements", () => {
    render(
      <EmailBodyView
        htmlBody={'<img src="x" onerror="window.__pwned = true">'}
        plainTextBody="img"
      />,
    );
    const body = screen.getByTestId("email-html-body");
    const img = body.querySelector("img");
    expect(img).not.toBeNull();
    expect(img?.getAttribute("onerror")).toBeNull();
    expect(body.innerHTML.toLowerCase()).not.toContain("onerror");
  });

  it("falls back to plain text (whitespace preserved) when there is no HTML", () => {
    render(<EmailBodyView htmlBody={null} plainTextBody={"Line 1\nLine 2"} />);
    expect(screen.queryByTestId("email-html-body")).not.toBeInTheDocument();
    expect(screen.getByText(/Line 1/)).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: /html view/i })).not.toBeInTheDocument();
  });

  it("toggles to the text view on demand", async () => {
    render(<EmailBodyView htmlBody="<p>rich</p>" plainTextBody="plain fallback" />);
    expect(screen.getByTestId("email-html-body")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: /text view/i }));
    expect(screen.queryByTestId("email-html-body")).not.toBeInTheDocument();
    expect(screen.getByText("plain fallback")).toBeInTheDocument();
  });
});
