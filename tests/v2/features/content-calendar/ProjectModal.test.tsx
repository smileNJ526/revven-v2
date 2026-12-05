/**
 * @file Tests (content-calendar): ProjectModal — closed state, required-field
 *   validation, brand-voice linking, and assembling the save payload.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProjectModal } from "@/v2/features/content-calendar/ProjectModal";
import type { BrandVoiceOption, BusinessProject } from "@/v2/features/content-calendar/types";

const brandVoice: BrandVoiceOption = {
  id: "kb1",
  name: "House Voice",
  brandVoiceId: "bv1",
  type: "brand_voice",
};

const editing: BusinessProject = {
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

function base(overrides: Partial<Parameters<typeof ProjectModal>[0]> = {}) {
  return {
    isOpen: true,
    onClose: vi.fn(),
    onSave: vi.fn(),
    editingProject: null,
    brandVoices: [brandVoice] as readonly BrandVoiceOption[],
    canSchedule: true,
    isSaving: false,
    ...overrides,
  };
}

describe("ProjectModal", () => {
  it("renders nothing when closed", () => {
    const { container } = render(<ProjectModal {...base({ isOpen: false })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("blocks save and shows errors when required fields are empty", () => {
    const props = base();
    render(<ProjectModal {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Create project/i }));
    expect(props.onSave).not.toHaveBeenCalled();
    expect(screen.getByText("Project name is required")).toBeInTheDocument();
  });

  it("saves the assembled input when valid", () => {
    const props = base();
    render(<ProjectModal {...props} />);
    fireEvent.change(screen.getByLabelText(/Project name/i), { target: { value: "Launch" } });
    fireEvent.change(screen.getByLabelText(/Business name/i), { target: { value: "Acme" } });
    fireEvent.change(screen.getByLabelText(/Industry/i), { target: { value: "SaaS" } });
    fireEvent.change(screen.getByLabelText(/Target audience/i), { target: { value: "founders" } });
    fireEvent.change(screen.getByLabelText(/Main offering/i), { target: { value: "analytics" } });
    fireEvent.change(screen.getByLabelText(/Unique value/i), { target: { value: "clarity" } });
    fireEvent.change(screen.getByLabelText(/Knowledge base/i), { target: { value: "kb1" } });
    fireEvent.click(screen.getByRole("button", { name: /Create project/i }));
    expect(props.onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        projectName: "Launch",
        businessName: "Acme",
        brandVoiceId: "kb1",
      }),
    );
  });

  it("prefills fields when editing and updates", () => {
    const props = base({ editingProject: editing });
    render(<ProjectModal {...props} />);
    expect(screen.getByLabelText(/Project name/i)).toHaveValue("Launch");
    fireEvent.click(screen.getByRole("button", { name: /Update project/i }));
    expect(props.onSave).toHaveBeenCalled();
  });
});
