/**
 * @file Tests (competitor-intelligence): the themed tab control — renders tabs,
 *   marks the active one, and fires onSelect.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational component test: nothing is mocked; callback is a spy.
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ProfileTabs, type ProfileTab } from "@/v2/features/competitor-intelligence/ProfileTabs";

const tabs: readonly ProfileTab[] = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];

describe("ProfileTabs", () => {
  it("marks the active tab and renders its panel", () => {
    render(
      <ProfileTabs tabs={tabs} activeId="a" onSelect={vi.fn()}>
        <p>Panel content</p>
      </ProfileTabs>,
    );
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Beta" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByText("Panel content")).toBeInTheDocument();
  });

  it("fires onSelect with the tab id", async () => {
    const onSelect = vi.fn();
    render(
      <ProfileTabs tabs={tabs} activeId="a" onSelect={onSelect}>
        <p>Panel content</p>
      </ProfileTabs>,
    );
    await userEvent.click(screen.getByRole("tab", { name: "Beta" }));
    expect(onSelect).toHaveBeenCalledWith("b");
  });
});
