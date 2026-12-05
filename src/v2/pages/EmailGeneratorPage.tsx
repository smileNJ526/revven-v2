/**
 * @file Email Generator tool page: project CRUD + email generation & refinement.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (project queries + create/
 * update/delete/generate/refine mutations), renders idle/loading/error/success
 * states around the presentational form and result, and performs side effects
 * (notifications, clipboard copy). Auth is enforced by the route's RequireAuth
 * wrapper.
 */
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useMemo, useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { EmailForm } from "@/v2/features/email-generator/EmailForm";
import { EmailResult } from "@/v2/features/email-generator/EmailResult";
import type {
  EmailProject,
  EmailProjectInput,
  GeneratedEmail,
} from "@/v2/features/email-generator/api";
import {
  useBrandVoices,
  useCreateProject,
  useDeleteProject,
  useGenerateEmails,
  useProjects,
  useRefineEmail,
  useUpdateProject,
} from "@/v2/features/email-generator/useEmailGenerator";

/** Extracts a user-facing message from an unknown error. */
function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Strips server-managed fields off a project to seed the edit form. */
function toInput(project: EmailProject): EmailProjectInput {
  const { id: _id, createdAt: _createdAt, updatedAt: _updatedAt, generatedEmails: _generated, ...input } =
    project;
  return input;
}

/** Renders the Email Generator (projects + email generation + refinement). */
export function EmailGeneratorPage(): ReactElement {
  const projects = useProjects();
  const brandVoices = useBrandVoices();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const generate = useGenerateEmails();
  const refine = useRefineEmail();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<EmailProject | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [emails, setEmails] = useState<readonly GeneratedEmail[]>([]);

  const projectList = useMemo(() => projects.data ?? [], [projects.data]);
  const selectedProject = useMemo<EmailProject | null>(() => {
    if (projectList.length === 0) {
      return null;
    }
    return projectList.find((project) => project.id === selectedId) ?? projectList[0] ?? null;
  }, [projectList, selectedId]);

  const voiceOptions = brandVoices.data ?? [];
  const savePending = createProject.isPending || updateProject.isPending;

  function selectProject(project: EmailProject | null): void {
    setSelectedId(project?.id ?? null);
    setEmails(project?.generatedEmails ?? []);
  }

  function handleSubmitProject(input: EmailProjectInput): void {
    if (editing !== null) {
      const id = editing.id;
      updateProject.mutate(
        { id, input },
        {
          onSuccess: (project) => {
            selectProject(project);
            setShowForm(false);
            setEditing(null);
            notify.success("Project updated successfully");
          },
          onError: (error) => {
            notify.danger("Error updating project", { description: messageOf(error) });
          },
        },
      );
      return;
    }
    createProject.mutate(input, {
      onSuccess: (project) => {
        selectProject(project);
        setShowForm(false);
        notify.success("Project created successfully");
      },
      onError: (error) => {
        notify.danger("Error saving project", { description: messageOf(error) });
      },
    });
  }

  function handleDeleteProject(id: string): void {
    deleteProject.mutate(id, {
      onSuccess: () => {
        if (selectedId === id) {
          setSelectedId(null);
          setEmails([]);
        }
        notify.success("Project deleted");
      },
      onError: (error) => {
        notify.danger("Error deleting project", { description: messageOf(error) });
      },
    });
  }

  function handleGenerate(): void {
    if (selectedProject === null) {
      return;
    }
    generate.mutate(
      { project: selectedProject, kbId: null },
      {
        onSuccess: (generated) => {
          setEmails(generated);
          notify.success("Emails ready!", {
            description: `Generated ${generated.length.toString()} high-converting email${
              generated.length > 1 ? "s" : ""
            }`,
          });
        },
        onError: (error) => {
          notify.danger("Unable to generate email", { description: messageOf(error) });
        },
      },
    );
  }

  function handleRefine(index: number, refinement: string): void {
    const existingEmail = emails[index];
    if (selectedProject === null || existingEmail === undefined) {
      return;
    }
    refine.mutate(
      { project: selectedProject, existingEmail, refinement, emailIndex: index },
      {
        onSuccess: (refined) => {
          setEmails((current) => current.map((email, i) => (i === index ? refined : email)));
          notify.success("Email refined!");
        },
        onError: (error) => {
          notify.danger("Unable to refine email", { description: messageOf(error) });
        },
      },
    );
  }

  function handleCopy(email: GeneratedEmail): void {
    void navigator.clipboard.writeText(email.body).then(
      () => {
        notify.success("Email copied to clipboard");
      },
      () => {
        notify.danger("Could not copy to clipboard");
      },
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="eg-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <EnvelopeIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="eg-heading" className="text-2xl font-semibold tracking-tight">
            Email Generator
          </h1>
          <p className="text-muted-foreground">
            Craft high-converting emails with proven copywriting frameworks.
          </p>
        </div>
      </header>

      {renderBody()}
    </section>
  );

  function renderBody(): ReactElement {
    if (projects.isPending) {
      return (
        <div
          className="flex items-center justify-center rounded-lg border bg-card p-10 text-sm text-muted-foreground"
          data-testid="projects-loading"
        >
          Loading projects…
        </div>
      );
    }

    if (projects.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(projects.error)}</p>
          <button
            type="button"
            onClick={() => {
              void projects.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    if (showForm) {
      return (
        <EmailForm
          isPending={savePending}
          initialValue={editing !== null ? toInput(editing) : null}
          brandVoices={voiceOptions}
          onSubmit={handleSubmitProject}
          onCancel={() => {
            setShowForm(false);
            setEditing(null);
          }}
        />
      );
    }

    if (projectList.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-10 text-center text-card-foreground">
          <h2 className="text-lg font-medium">No email projects yet</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create your first project to define your audience, offer, and copywriting framework.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowForm(true);
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Create Project
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-4 rounded-lg border bg-card p-4 text-card-foreground sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1">
            <label htmlFor="eg-select-project" className="block text-sm font-medium text-foreground">
              Project
            </label>
            <select
              id="eg-select-project"
              value={selectedProject?.id ?? ""}
              onChange={(event) => {
                const next =
                  projectList.find((project) => project.id === event.target.value) ?? null;
                selectProject(next);
              }}
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {projectList.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.projectName}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEditing(selectedProject);
                setShowForm(true);
              }}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedProject !== null) {
                  handleDeleteProject(selectedProject.id);
                }
              }}
              className="inline-flex items-center justify-center rounded-md border border-input bg-background px-3 py-2 text-sm font-medium text-destructive transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setShowForm(true);
              }}
              className="inline-flex items-center justify-center rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              New Project
            </button>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleGenerate}
            disabled={generate.isPending || selectedProject === null}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {generate.isPending ? "Generating emails…" : "Generate Emails"}
          </button>
        </div>

        <div aria-live="polite">
          <EmailResult
            isGenerating={generate.isPending}
            isRefining={refine.isPending}
            emails={emails}
            onRegenerate={handleGenerate}
            onRefine={handleRefine}
            onCopy={handleCopy}
          />
        </div>
      </div>
    );
  }
}
