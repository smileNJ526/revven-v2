/**
 * @file Tests (content-calendar): DayCard + CalendarDisplay — image
 *   generation, inline caption/visual edit + save, the scheduled state, and
 *   strategy notes rendering.
 * @layer test
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Mocks the notifications facade so copy actions do not touch the DOM toast.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CalendarDisplay } from "@/v2/features/content-calendar/CalendarDisplay";
import { DayCard } from "@/v2/features/content-calendar/DayCard";
import type { CalendarDay, GeneratedCalendar } from "@/v2/features/content-calendar/types";

vi.mock("@/v2/components/notifications/notify", () => ({
  notify: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), danger: vi.fn() },
}));

const day: CalendarDay = {
  day: "Monday",
  angle: "Motivation Monday",
  visualConcept: "a bright desk",
  caption: "Start strong",
  engagementAngle: "ask a question",
  bestPostTime: "9:00 AM",
  hashtags: ["#growth"],
};

function baseDayProps(overrides: Partial<Parameters<typeof DayCard>[0]> = {}) {
  return {
    day,
    scheduledPostId: undefined,
    isGeneratingImage: false,
    onGenerateImage: vi.fn(),
    onUpdateCaption: vi.fn(),
    onUpdateVisualConcept: vi.fn(),
    onSchedule: vi.fn(),
    ...overrides,
  };
}

describe("DayCard", () => {
  it("renders the day content", () => {
    render(<DayCard {...baseDayProps()} />);
    expect(screen.getByText("Motivation Monday")).toBeInTheDocument();
    expect(screen.getByText("Start strong")).toBeInTheDocument();
    expect(screen.getByText("#growth")).toBeInTheDocument();
  });

  it("generates a visual from the concept", () => {
    const props = baseDayProps();
    render(<DayCard {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Create visual/i }));
    expect(props.onGenerateImage).toHaveBeenCalledWith("a bright desk");
  });

  it("edits and saves the caption", () => {
    const props = baseDayProps();
    render(<DayCard {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /^Edit$/i }));
    fireEvent.change(screen.getByDisplayValue("Start strong"), { target: { value: "New copy" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(props.onUpdateCaption).toHaveBeenCalledWith("New copy");
  });

  it("edits and saves the visual concept", () => {
    const props = baseDayProps();
    render(<DayCard {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /Edit prompt/i }));
    fireEvent.change(screen.getByDisplayValue("a bright desk"), { target: { value: "new scene" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(props.onUpdateVisualConcept).toHaveBeenCalledWith("new scene");
  });

  it("schedules the day with the current image", () => {
    const props = baseDayProps({ day: { ...day, imageUrl: "https://img/1.png" } });
    render(<DayCard {...props} />);
    fireEvent.click(screen.getByRole("button", { name: /^Schedule$/i }));
    expect(props.onSchedule).toHaveBeenCalledWith("https://img/1.png");
  });

  it("shows a disabled scheduled state", () => {
    render(<DayCard {...baseDayProps({ scheduledPostId: "post1" })} />);
    expect(screen.getByRole("button", { name: /Scheduled/i })).toBeDisabled();
  });
});

describe("CalendarDisplay", () => {
  const calendar: GeneratedCalendar = {
    businessName: "Acme",
    weekRange: "Jan 1 - Jan 7, 2026",
    days: [day, { ...day, day: "Tuesday", angle: "Tip Tuesday" }],
    strategyNotes: { contentMix: "80/20", keyThemes: "growth", conversionPath: "DM" },
  };

  it("renders strategy notes and a card per day", () => {
    render(
      <CalendarDisplay
        calendar={calendar}
        scheduledMap={new Map()}
        generatingIndex={null}
        onGenerateImage={vi.fn()}
        onUpdateDay={vi.fn()}
        onSchedule={vi.fn()}
      />,
    );
    expect(screen.getByText("80/20")).toBeInTheDocument();
    expect(screen.getByText("Motivation Monday")).toBeInTheDocument();
    expect(screen.getByText("Tip Tuesday")).toBeInTheDocument();
  });

  it("forwards day updates with the correct index", () => {
    const onUpdateDay = vi.fn();
    render(
      <CalendarDisplay
        calendar={calendar}
        scheduledMap={new Map()}
        generatingIndex={null}
        onGenerateImage={vi.fn()}
        onUpdateDay={onUpdateDay}
      />,
    );
    const [firstEdit] = screen.getAllByRole("button", { name: /^Edit$/i });
    if (firstEdit === undefined) {
      throw new Error("Expected an Edit button");
    }
    fireEvent.click(firstEdit);
    fireEvent.change(screen.getByDisplayValue("Start strong"), { target: { value: "Edited" } });
    fireEvent.click(screen.getByRole("button", { name: /^Save$/i }));
    expect(onUpdateDay).toHaveBeenCalledWith(0, { caption: "Edited" });
  });
});
