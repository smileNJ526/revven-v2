/**
 * @file Tests (brand-kit): the contact-details form — validation + submit.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component: mocks nothing.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ContactForm } from "@/v2/features/brand-kit/ContactForm";

describe("ContactForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps submit disabled until name and a valid email are entered", async () => {
    const onGenerate = vi.fn();
    render(<ContactForm isPending={false} onGenerate={onGenerate} />);

    const submit = screen.getByRole("button", { name: /generate brand kit/i });
    expect(submit).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/full name/i), "Jane");
    await userEvent.type(screen.getByLabelText(/email/i), "jane@example.com");
    expect(submit).toBeEnabled();
  });

  it("submits the collected details when valid", async () => {
    const onGenerate = vi.fn();
    render(<ContactForm isPending={false} onGenerate={onGenerate} />);

    await userEvent.type(screen.getByLabelText(/full name/i), "Jane");
    await userEvent.type(screen.getByLabelText(/email/i), "jane@example.com");
    await userEvent.type(screen.getByLabelText(/phone/i), "555");
    await userEvent.click(screen.getByRole("button", { name: /generate brand kit/i }));

    expect(onGenerate).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Jane", email: "jane@example.com", phone: "555" }),
    );
  });

  it("disables submit while a generation batch is pending", () => {
    render(<ContactForm isPending onGenerate={vi.fn()} />);
    expect(screen.getByRole("button", { name: /generating/i })).toBeDisabled();
  });
});
