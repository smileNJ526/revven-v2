/**
 * @file Newsletter Generator tool page: project CRUD + news curation + draft.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (project queries + create/
 * update/delete/fetch/generate mutations), renders idle/loading/error/success
 * states around the presentational form and result, and performs side effects
 * (notifications, clipboard copy). Auth is enforced by the route's RequireAuth
 * wrapper.
 */
import { NewspaperIcon } from "@heroicons/react/24/outline";
import { useMemo, useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { NewsletterForm } from "@/v2/features/newsletter-generator/NewsletterForm";
import { NewsletterResult } from "@/v2/features/newsletter-generator/NewsletterResult";
import type {
  NewsletterProject,
  NewsletterProjectInput,
} from "@/v2/features/newsletter-generator/api";
import { buildQuery } from "@/v2/features/newsletter-generator/constants";
import {
  useCreateProject,
  useDeleteProject,
  useFetchNews,
  useGenerateNewsletter,
  useKnowledgeBases,
  useProjects,
  useUpdateProject,
} from "@/v2/features/newsletter-generator/useNewsletterGenerator";

/** Extracts a user-facing message from an unknown error. */
function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the Newsletter Generator (projects + news curation + draft). */
export function NewsletterGeneratorPage(): ReactElement {
  const projects = useProjects();
  const knowledgeBases = useKnowledgeBases();
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const fetchNews = useFetchNews();
  const generate = useGenerateNewsletter();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState<NewsletterProject | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [customKeywords, setCustomKeywords] = useState("");
  const [selectedArticles, setSelectedArticles] = useState<Set<number>>(new Set());

  const projectList = useMemo(() => projects.data ?? [], [projects.data]);
  const selectedProject = useMemo<NewsletterProject | null>(() => {
    if (projectList.length === 0) {
      return null;
    }
    return projectList.find((project) => project.id === selectedId) ?? projectList[0] ?? null;
  }, [projectList, selectedId]);

  const kbOptions = knowledgeBases.data ?? [];
  const articles = fetchNews.data ?? [];

  function handleSubmitProject(input: NewsletterProjectInput): void {
    if (editing !== null) {
      const id = editing.id;
      updateProject.mutate(
        { id, input },
        {
          onSuccess: (project) => {
            setSelectedId(project.id);
            setShowForm(false);
            setEditing(null);
            notify.success("Project updated successfully");
          },
          onError: (error) => {
            notify.danger("Error saving project", { description: messageOf(error) });
          },
        },
      );
      return;
    }
    createProject.mutate(input, {
      onSuccess: (project) => {
        setSelectedId(project.id);
        setShowForm(false);
        notify.success("Project saved successfully");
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
        }
        fetchNews.reset();
        setSelectedArticles(new Set());
        notify.success("Project deleted");
      },
      onError: (error) => {
        notify.danger("Error deleting project", { description: messageOf(error) });
      },
    });
  }

  function handleFetchNews(): void {
    if (selectedProject === null) {
      return;
    }
    const query = buildQuery(customKeywords, selectedProject.industry);
    generate.reset();
    fetchNews.mutate(
      { query, dateRange: selectedProject.defaultDateRange },
      {
        onSuccess: (fetched) => {
          if (fetched.length === 0) {
            notify.warning("No articles found", {
              description: "Try different keywords or a wider date range.",
            });
            setSelectedArticles(new Set());
            return;
          }
          const preselect = new Set(
            fetched
              .slice(0, selectedProject.defaultArticles)
              .map((_article, index) => index),
          );
          setSelectedArticles(preselect);
          notify.success(`Found ${fetched.length.toString()} articles`);
        },
        onError: (error) => {
          notify.danger("Failed to fetch articles", { description: messageOf(error) });
          setSelectedArticles(new Set());
        },
      },
    );
  }

  function handleToggleArticle(index: number): void {
    setSelectedArticles((current) => {
      const next = new Set(current);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  }

  function handleGenerate(): void {
    if (selectedProject === null || selectedArticles.size === 0) {
      return;
    }
    const chosen = Array.from(selectedArticles)
      .map((index) => articles[index])
      .filter((article): article is (typeof articles)[number] => article !== undefined);
    generate.mutate(
      { articles: chosen, project: selectedProject },
      {
        onSuccess: () => {
          notify.success("Newsletter draft ready");
        },
        onError: (error) => {
          notify.danger("Unable to generate newsletter", { description: messageOf(error) });
        },
      },
    );
  }

  function handleCopy(): void {
    const draft = generate.data;
    if (draft === undefined) {
      return;
    }
    void navigator.clipboard.writeText(draft).then(
      () => {
        notify.success("Draft copied to clipboard");
      },
      () => {
        notify.danger("Could not copy to clipboard");
      },
    );
  }

  const savePending = createProject.isPending || updateProject.isPending;

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ng-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <NewspaperIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ng-heading" className="text-2xl font-semibold tracking-tight">
            Newsletter Generator
          </h1>
          <p className="text-muted-foreground">Curate news into ready-to-send drafts.</p>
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
        <NewsletterForm
          isPending={savePending}
          initialValue={editing}
          knowledgeBases={kbOptions}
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
          <h2 className="text-lg font-medium">No projects configured</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create your first project to define your audience, tone, and industry keywords.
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
            <label htmlFor="ng-select-project" className="block text-sm font-medium text-foreground">
              Project
            </label>
            <select
              id="ng-select-project"
              value={selectedProject?.id ?? ""}
              onChange={(event) => {
                setSelectedId(event.target.value);
                fetchNews.reset();
                generate.reset();
                setSelectedArticles(new Set());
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

        <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground sm:flex-row sm:items-end">
          <div className="flex-1">
            <label htmlFor="ng-keywords" className="block text-sm font-medium text-foreground">
              Search keywords
            </label>
            <input
              id="ng-keywords"
              type="text"
              value={customKeywords}
              onChange={(event) => {
                setCustomKeywords(event.target.value);
              }}
              placeholder={
                selectedProject !== null
                  ? `Defaults to: ${selectedProject.industry}`
                  : "Search news…"
              }
              className="mt-1 block w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="button"
            onClick={handleFetchNews}
            disabled={fetchNews.isPending}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {fetchNews.isPending ? "Scanning…" : "Fetch News"}
          </button>
        </div>

        <div aria-live="polite">
          <NewsletterResult
            isFetching={fetchNews.isPending}
            isGenerating={generate.isPending}
            articles={articles}
            selected={selectedArticles}
            newsletter={generate.data ?? null}
            onToggle={handleToggleArticle}
            onGenerate={handleGenerate}
            onCopy={handleCopy}
          />
        </div>
      </div>
    );
  }
}
