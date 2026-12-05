/**
 * @file Content Calendar project picker — presentational.
 * @layer feature:content-calendar (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: selects the active project and exposes new/edit/delete
 * intents to the page. It never fetches or mutates.
 */
import { PencilSquareIcon, PlusIcon, TrashIcon } from "@heroicons/react/24/outline";
import type { ReactElement } from "react";
import type { BusinessProject } from "@/v2/features/content-calendar/types";

/** Props for {@link ProjectSelector}. */
export interface ProjectSelectorProps {
  /** All of the user's projects. */
  projects: readonly BusinessProject[];
  /** The currently selected project's id, if any. */
  selectedProjectId: string | undefined;
  /** Selects a project by id. */
  onSelect: (projectId: string) => void;
  /** Opens the create-project form. */
  onNew: () => void;
  /** Opens the edit form for a project. */
  onEdit: (project: BusinessProject) => void;
  /** Requests deletion of a project. */
  onDelete: (project: BusinessProject) => void;
}

const SELECT_CLASS =
  "block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const ICON_BTN_CLASS =
  "inline-flex items-center justify-center rounded-md border border-input bg-background p-2 text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** Renders the project dropdown plus new/edit/delete controls. */
export function ProjectSelector({
  projects,
  selectedProjectId,
  onSelect,
  onNew,
  onEdit,
  onDelete,
}: ProjectSelectorProps): ReactElement {
  const selected = projects.find((project) => project.id === selectedProjectId);

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1">
        <label htmlFor="cc-project" className="mb-1 block text-sm font-medium text-foreground">
          Active project
        </label>
        <select
          id="cc-project"
          className={SELECT_CLASS}
          value={selectedProjectId ?? ""}
          onChange={(event) => {
            onSelect(event.target.value);
          }}
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.projectName} — {project.businessName}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <button type="button" className={ICON_BTN_CLASS} onClick={onNew} aria-label="New project">
          <PlusIcon className="h-5 w-5" />
        </button>
        {selected !== undefined && (
          <>
            <button
              type="button"
              className={ICON_BTN_CLASS}
              onClick={() => {
                onEdit(selected);
              }}
              aria-label="Edit project"
            >
              <PencilSquareIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              className={`${ICON_BTN_CLASS} text-destructive`}
              onClick={() => {
                onDelete(selected);
              }}
              aria-label="Delete project"
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
