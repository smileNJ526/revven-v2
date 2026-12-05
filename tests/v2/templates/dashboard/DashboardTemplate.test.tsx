/**
 * @file Tests: dashboard template — stats, grouped activity, client cards.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { ArrowUpCircleIcon } from "@heroicons/react/20/solid";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "@tests/v2/utils";
import {
  DashboardTemplate,
  type DashboardTemplateProps,
} from "@/v2/templates/dashboard/DashboardTemplate";

const baseProps: DashboardTemplateProps = {
  title: "Overview",
  periods: [
    { name: "Last 7 days", current: true },
    { name: "All-time", current: false },
  ],
  actionLabel: "New item",
  stats: [
    { name: "Revenue", value: "$405,091.00", change: "+4.75%", changeType: "positive" },
    { name: "Expenses", value: "$30,156.00", change: "+10.18%", changeType: "negative" },
  ],
  days: [
    {
      date: "Today",
      dateTime: "2026-07-17",
      transactions: [
        {
          id: "t1",
          invoiceNumber: "00012",
          href: "#",
          amount: "$7,600.00 USD",
          tax: "$500.00",
          status: { label: "Paid", tone: "positive" },
          client: "Reform",
          description: "Website redesign",
          icon: ArrowUpCircleIcon,
        },
        {
          id: "t2",
          invoiceNumber: "00011",
          href: "#",
          amount: "$10,000.00 USD",
          status: { label: "Overdue", tone: "negative" },
          client: "Tuple",
          description: "Logo design",
          icon: ArrowUpCircleIcon,
        },
      ],
    },
  ],
  clients: [
    {
      id: "c1",
      name: "SavvyCal",
      initial: "S",
      lastInvoice: {
        date: "January 22, 2026",
        dateTime: "2026-01-22",
        amount: "$14,000.00",
        status: { label: "Settled", tone: "positive" },
      },
    },
  ],
};

describe("DashboardTemplate", () => {
  it("renders the header row: title, period filters, and the primary action", async () => {
    const onAction = vi.fn();
    const onPeriodSelect = vi.fn();
    renderWithProviders(
      <DashboardTemplate {...baseProps} onAction={onAction} onPeriodSelect={onPeriodSelect} />,
    );

    expect(screen.getByRole("heading", { name: "Overview" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "All-time" }));
    expect(onPeriodSelect).toHaveBeenCalledWith("All-time");

    await userEvent.click(screen.getByRole("button", { name: "New item" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("renders every stat with value and change", () => {
    renderWithProviders(<DashboardTemplate {...baseProps} />);

    expect(screen.getByText("Revenue")).toBeInTheDocument();
    expect(screen.getByText("$405,091.00")).toBeInTheDocument();
    expect(screen.getByText("+4.75%")).toBeInTheDocument();
    expect(screen.getByText("Expenses")).toBeInTheDocument();
  });

  it("renders grouped activity: day header, amounts, status badges, invoice numbers", () => {
    renderWithProviders(<DashboardTemplate {...baseProps} />);

    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("$7,600.00 USD")).toBeInTheDocument();
    expect(screen.getByText("Paid")).toBeInTheDocument();
    expect(screen.getByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("#00012")).toBeInTheDocument();
    expect(screen.getByText("$500.00 tax")).toBeInTheDocument();
    expect(screen.getByText("Reform")).toBeInTheDocument();
  });

  it("renders client cards with initial, name, and last invoice", () => {
    renderWithProviders(<DashboardTemplate {...baseProps} />);

    expect(screen.getByText("SavvyCal")).toBeInTheDocument();
    expect(screen.getByText("S")).toBeInTheDocument();
    expect(screen.getByText("$14,000.00")).toBeInTheDocument();
    expect(screen.getByText("Last invoice")).toBeInTheDocument();
    expect(screen.getByText(/view all/i)).toBeInTheDocument();
  });
});
