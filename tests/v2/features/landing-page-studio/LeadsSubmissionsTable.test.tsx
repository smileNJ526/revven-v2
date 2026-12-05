/**
 * @file Tests: Landing Page Studio LeadsSubmissionsTable (render, CSV export,
 *   resend).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * CSV export is a self-contained client-side effect, so the object-URL API is
 * stubbed and `notify` is mocked.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LeadsSubmissionsTable } from "@/v2/features/landing-page-studio/LeadsSubmissionsTable";
import type { FormSubmission } from "@/v2/features/landing-page-studio/api";

const notify = vi.hoisted(() => ({
  success: vi.fn(),
  danger: vi.fn(),
  info: vi.fn(),
  warning: vi.fn(),
}));
vi.mock("@/v2/components/notifications/notify", () => ({ notify }));

const createObjectURL = vi.fn(() => "blob:mock");

function makeSubmission(overrides: Partial<FormSubmission> = {}): FormSubmission {
  return {
    id: "s1",
    email: "lead@example.com",
    firstName: "Lee",
    lastName: "Roy",
    phone: null,
    company: "Globex",
    leadMagnetSent: true,
    createdAt: new Date().toISOString(),
    landingPageName: "Acme",
    leadMagnetTitle: "Guide",
    ...overrides,
  };
}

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
});

describe("LeadsSubmissionsTable", () => {
  it("shows an empty state when there are no leads", () => {
    render(<LeadsSubmissionsTable submissions={[]} onResend={vi.fn()} resendingId={null} />);
    expect(screen.getByText(/no leads yet/i)).toBeInTheDocument();
  });

  it("renders leads and exports them to CSV", async () => {
    render(
      <LeadsSubmissionsTable submissions={[makeSubmission()]} onResend={vi.fn()} resendingId={null} />,
    );
    expect(screen.getByText("lead@example.com")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /export csv/i }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenCalledWith(
      "Leads exported",
      expect.objectContaining({ description: expect.stringContaining("1 lead") as string }),
    );
  });

  it("invokes onResend for a row", async () => {
    const onResend = vi.fn();
    const submission = makeSubmission({ leadMagnetSent: false });
    render(
      <LeadsSubmissionsTable submissions={[submission]} onResend={onResend} resendingId={null} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /resend/i }));
    expect(onResend).toHaveBeenCalledWith(submission);
  });
});
