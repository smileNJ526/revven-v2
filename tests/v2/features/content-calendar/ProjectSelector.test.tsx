/**
 * @file Tests (content-calendar): the ProjectSelector — selection change and
 *   the new/edit/delete callbacks (edit/delete only when a project is active).
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectSelector } from "@/v2/features/content-calendar/ProjectSelector";
import type { BusinessProject } from "@/v2/features/content-calendar/types";

const project: BusinessProject = {
  id: "p1",
  projectName: "Launch",
  businessName: "Acme",
  industry: "SaaS",
  targetAudience: "founders",
  mainOffering: "analytics",
  uniqueValue: "clarity",
  brandVoice: "Professional",
  primaryGoal: "Leads",
  platform: "Instagram",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function renderSelector(overrides: Partial<Parameters<typeof ProjectSelector>[0]> = {}) {
  const props = {
    projects: [project],
    selectedProjectId: "p1",
    onSelect: vi.fn(),
    onNew: vi.fn(),
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  };
  render(<ProjectSelector {...props} />);
  return props;
}

describe("ProjectSelector", () => {
  it("selects a project on change", () => {
    const props = renderSelector();
    fireEvent.change(screen.getByLabelText("Active project"), { target: { value: "p1" } });
    expect(props.onSelect).toHaveBeenCalledWith("p1");
  });

  it("fires new/edit/delete callbacks when a project is active", () => {
    const props = renderSelector();
    fireEvent.click(screen.getByLabelText("New project"));
    fireEvent.click(screen.getByLabelText("Edit project"));
    fireEvent.click(screen.getByLabelText("Delete project"));
    expect(props.onNew).toHaveBeenCalled();
    expect(props.onEdit).toHaveBeenCalledWith(project);
    expect(props.onDelete).toHaveBeenCalledWith(project);
  });

  it("hides edit/delete when no project is selected", () => {
    renderSelector({ selectedProjectId: undefined });
    expect(screen.queryByLabelText("Edit project")).toBeNull();
    expect(screen.queryByLabelText("Delete project")).toBeNull();
  });
});
