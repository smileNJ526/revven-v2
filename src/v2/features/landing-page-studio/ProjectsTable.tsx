/**
 * @file Landing Page Studio saved-projects table — presentational.
 * @layer feature:landing-page-studio (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Presentational: renders summary stats and a table of saved projects with Open
 * and Delete actions (the page owns navigation and the delete mutation, and
 * reports the in-flight row via `deletingId`). Duplicate/Download are shown but
 * disabled — honest placeholders rather than dead buttons.
 */
import {
  ArrowTopRightOnSquareIcon,
  DocumentDuplicateIcon,
  PencilSquareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import type { LandingPageProject } from "./api";

/** Props for {@link ProjectsTable}. */
export interface ProjectsTableProps {
  /** Projects to display, newest first. */
  projects: readonly LandingPageProject[];
  /** Opens a project in the wizard. */
  onOpen: (project: LandingPageProject) => void;
  /** Deletes a project. */
  onDelete: (project: LandingPageProject) => void;
  /** Id of the row whose delete is in flight, or null. */
  deletingId: string | null;
}

function formatDate(iso: string): string {
  if (iso === "") return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString();
}

/** Stat cards + a table of saved landing-page projects. */
export function ProjectsTable({
  projects,
  onOpen,
  onDelete,
  deletingId,
}: ProjectsTableProps): ReactElement {
  const total = projects.length;
  const completed = projects.filter((project) => project.generatedCopy !== undefined).length;
  const drafts = total - completed;

  const stats: readonly { readonly label: string; readonly value: number }[] = [
    { label: "Total", value: total },
    { label: "Completed", value: completed },
    { label: "Drafts", value: drafts },
  ];

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
        <h2 className="text-lg font-medium">No landing pages yet</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          Create your first landing page from the Create New tab to see it here.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border bg-card p-4 text-card-foreground">
            <dt className="text-xs font-medium text-muted-foreground">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-semibold">{stat.value}</dd>
          </div>
        ))}
      </dl>

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">
                Landing page
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Status
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Views
              </th>
              <th scope="col" className="px-4 py-3 font-medium">
                Updated
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {projects.map((project) => {
              const isDeleting = deletingId === project.id;
              return (
                <tr key={project.id} className="text-card-foreground">
                  <td className="px-4 py-3">
                    <span className="font-medium">
                      {project.businessName === "" ? "Untitled" : project.businessName}
                    </span>
                    <span className="block text-xs text-muted-foreground">{project.industry}</span>
                  </td>
                  <td className="px-4 py-3">
                    {project.isPublished ? (
                      <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                        Draft
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{project.pageViews.toLocaleString()}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(project.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onOpen(project);
                        }}
                        aria-label={`Open ${project.businessName}`}
                        className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
                        Open
                      </button>
                      {project.isPublished && project.publicUrl !== null && (
                        <a
                          href={project.publicUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`View ${project.businessName} live`}
                          className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <ArrowTopRightOnSquareIcon className="h-4 w-4" aria-hidden="true" />
                          View
                        </a>
                      )}
                      <button
                        type="button"
                        disabled
                        title="Duplicate is coming soon"
                        aria-label="Duplicate (coming soon)"
                        className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-muted-foreground opacity-50"
                      >
                        <DocumentDuplicateIcon className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDelete(project);
                        }}
                        disabled={isDeleting}
                        aria-label={`Delete ${project.businessName}`}
                        className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2.5 py-1.5 text-xs font-medium text-destructive transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" aria-hidden="true" />
                        {isDeleting ? "Deleting…" : "Delete"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
