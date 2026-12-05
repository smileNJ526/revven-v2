/**
 * @file VSL Generator tool page: project brief form + generated script.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (project query + save/delete/
 * generate mutations), renders the idle/loading/error/success states around the
 * presentational form and result, and performs the download side effect. Auth is
 * enforced by the route's RequireAuth wrapper.
 */
import { VideoCameraIcon } from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import type { VslProject, VslProjectDraft } from "@/v2/features/vsl-generator/api";
import { VslForm } from "@/v2/features/vsl-generator/VslForm";
import { VslResult } from "@/v2/features/vsl-generator/VslResult";
import {
  useDeleteProject,
  useGenerateScript,
  useProjects,
  useSaveProject,
} from "@/v2/features/vsl-generator/useVslGenerator";

function toDraft(project: VslProject): VslProjectDraft {
  const { id: _id, generatedScript: _script, ...draft } = project;
  return draft;
}

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the VSL Generator (project management + script generation). */
export function VSLGeneratorPage(): ReactElement {
  const { user } = useAuth();
  const projectsQuery = useProjects(user?.id);
  const save = useSaveProject();
  const remove = useDeleteProject();
  const generate = useGenerateScript();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<VslProject | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [script, setScript] = useState<string | null>(null);

  const projects = useMemo(() => projectsQuery.data ?? [], [projectsQuery.data]);
  const selected = projects.find((project) => project.id === selectedId) ?? null;

  // Select the first project once the list loads, and hydrate its saved script.
  useEffect(() => {
    if (selectedId === null && projects.length > 0) {
      const first = projects[0];
      if (first) {
        setSelectedId(first.id);
        setScript(first.generatedScript);
      }
    }
  }, [projects, selectedId]);

  function handleSelect(project: VslProject): void {
    setSelectedId(project.id);
    setScript(project.generatedScript);
  }

  function handleSave(draft: VslProjectDraft): void {
    if (!user) {
      return;
    }
    const projectId = editing?.id ?? null;
    save.mutate(
      { userId: user.id, draft, projectId },
      {
        onSuccess: (saved) => {
          notify.success(projectId ? "Project updated" : "Project saved");
          setSelectedId(saved.id);
          setScript(saved.generatedScript);
          setIsFormOpen(false);
          setEditing(null);
        },
        onError: (error) => {
          notify.danger("Unable to save project", { description: messageOf(error) });
        },
      },
    );
  }

  function handleDelete(projectId: string): void {
    remove.mutate(projectId, {
      onSuccess: () => {
        notify.success("Project deleted");
        if (selectedId === projectId) {
          setSelectedId(null);
          setScript(null);
        }
      },
      onError: (error) => {
        notify.danger("Unable to delete project", { description: messageOf(error) });
      },
    });
  }

  function runGenerate(refinement: string | null): void {
    if (!selected) {
      return;
    }
    generate.mutate(
      {
        project: selected,
        existingScript: refinement !== null ? script : null,
        refinement,
      },
      {
        onSuccess: (nextScript) => {
          setScript(nextScript);
          notify.success(refinement !== null ? "Script refined" : "VSL script ready!");
        },
        onError: (error) => {
          notify.danger("Unable to generate script", { description: messageOf(error) });
        },
      },
    );
  }

  function handleDownload(): void {
    if (selected === null || script === null || script === "") {
      return;
    }
    const blob = new Blob([script], { type: "text/plain" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = `${selected.projectName}-vsl-script.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function openNewForm(): void {
    setEditing(null);
    setIsFormOpen(true);
  }

  function openEditForm(): void {
    if (selected) {
      setEditing(selected);
      setIsFormOpen(true);
    }
  }

  function renderLeft(): ReactElement {
    if (isFormOpen) {
      return (
        <VslForm
          isPending={save.isPending}
          initialDraft={editing ? toDraft(editing) : undefined}
          onSubmit={handleSave}
          onCancel={() => {
            setIsFormOpen(false);
            setEditing(null);
          }}
        />
      );
    }

    if (projectsQuery.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(projectsQuery.error)}</p>
          <button
            type="button"
            onClick={() => {
              void projectsQuery.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Projects</h2>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            New Project
          </button>
        </div>

        {projectsQuery.isPending ? (
          <div
            className="flex min-h-[120px] items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 text-sm text-muted-foreground"
            data-testid="projects-loading"
          >
            Loading projects…
          </div>
        ) : projects.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No VSL projects yet. Create your first project to begin.
          </p>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="VSL projects">
            {projects.map((project) => {
              const isActive = project.id === selectedId;
              return (
                <li key={project.id}>
                  <div
                    className={`flex items-center justify-between gap-2 rounded-md border p-3 transition-colors ${
                      isActive ? "border-primary bg-primary/5" : "hover:bg-muted"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        handleSelect(project);
                      }}
                      className="flex-1 text-left focus-visible:outline-none"
                    >
                      <span className="block text-sm font-medium text-foreground">
                        {project.projectName}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {project.productName}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDelete(project.id);
                      }}
                      aria-label={`Delete ${project.projectName}`}
                      className="rounded p-1 text-muted-foreground transition-colors hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span aria-hidden="true">×</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {selected && (
          <button
            type="button"
            onClick={openEditForm}
            className="inline-flex w-fit items-center justify-center rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Edit Settings
          </button>
        )}
      </div>
    );
  }

  function renderResult(): ReactElement {
    if (generate.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(generate.error)}</p>
          <button
            type="button"
            onClick={() => {
              runGenerate(null);
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <VslResult
        isPending={generate.isPending}
        hasProject={selected !== null}
        script={script}
        onGenerate={() => {
          runGenerate(null);
        }}
        onRefine={(refinement) => {
          runGenerate(refinement);
        }}
        onDownload={handleDownload}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="vsl-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <VideoCameraIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="vsl-heading" className="text-2xl font-semibold tracking-tight">
            VSL Generator
          </h1>
          <p className="text-muted-foreground">
            Generate high-converting video sales letter scripts from a product brief.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        {renderLeft()}
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
