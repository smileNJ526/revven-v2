/**
 * @file A small, themed tab control for the competitor profile. Presentational:
 *   it owns the active-tab UI state and renders the selected panel via a slot.
 * @layer feature:competitor-intelligence (component)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Kept dependency-free (no Radix) so it stays trivially testable and token-only.
 */
import type { ReactElement, ReactNode } from "react";

/** One selectable tab. */
export interface ProfileTab {
  /** Stable id (also the panel key). */
  readonly id: string;
  /** Visible label. */
  readonly label: string;
}

/** Props for {@link ProfileTabs}. */
export interface ProfileTabsProps {
  /** The tabs to render, left-to-right. */
  readonly tabs: readonly ProfileTab[];
  /** The currently active tab id. */
  readonly activeId: string;
  /** Called when the user selects a different tab. */
  readonly onSelect: (id: string) => void;
  /** The active tab's panel content. */
  readonly children: ReactNode;
}

/** Renders a themed, keyboard-accessible tab strip plus its active panel. */
export function ProfileTabs({
  tabs,
  activeId,
  onSelect,
  children,
}: ProfileTabsProps): ReactElement {
  return (
    <div className="flex flex-col gap-6">
      <div
        role="tablist"
        aria-label="Competitor sections"
        className="flex flex-wrap gap-1 border-b"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                onSelect(tab.id);
              }}
              className={`-mb-px rounded-t-md border-b-2 px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-card-foreground"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div role="tabpanel">{children}</div>
    </div>
  );
}
