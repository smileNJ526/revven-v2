/**
 * @file Tests (competitor-intelligence): the StatCard presentational tile.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked.
 */
import { UsersIcon } from "@heroicons/react/24/outline";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StatCard } from "@/v2/features/competitor-intelligence/StatCard";

describe("StatCard", () => {
  it("renders the label, value, and hint", () => {
    render(<StatCard label="Competitors" value={7} hint="Being tracked" icon={UsersIcon} />);
    expect(screen.getByText("Competitors")).toBeInTheDocument();
    expect(screen.getByText("7")).toBeInTheDocument();
    expect(screen.getByText("Being tracked")).toBeInTheDocument();
  });

  it("renders string values", () => {
    render(<StatCard label="Rate" value="3.5" hint="per week" icon={UsersIcon} />);
    expect(screen.getByText("3.5")).toBeInTheDocument();
  });
});
