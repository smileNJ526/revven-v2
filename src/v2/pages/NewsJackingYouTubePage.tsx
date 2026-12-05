/**
 * @file News-Jacking YouTube tool page: project setup + news search + script.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycles (create/search/generate
 * mutations + project/brand-voice queries), renders the idle/loading/error/
 * success states around the presentational form and result, and performs the
 * copy side effect. Auth is enforced by the route's RequireAuth wrapper.
 */
import { VideoCameraIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { NewsJackingForm, type ScriptBrief } from "@/v2/features/news-jacking-youtube/NewsJackingForm";
import { NewsJackingResult } from "@/v2/features/news-jacking-youtube/NewsJackingResult";
import type {
  CreateProjectInput,
  NewsArticle,
  NewsSearchInput,
  YouTubeScriptProject,
} from "@/v2/features/news-jacking-youtube/api";
import {
  useBrandVoices,
  useCreateProject,
  useGenerateScript,
  useProjects,
  useSearchNews,
} from "@/v2/features/news-jacking-youtube/useNewsJacking";

function messageFor(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the News-Jacking YouTube tool (setup + search + result states). */
export function NewsJackingYouTubePage(): ReactElement {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const projectsQuery = useProjects(userId ?? undefined);
  const brandVoicesQuery = useBrandVoices(userId ?? undefined);
  const createProject = useCreateProject();
  const searchNews = useSearchNews();
  const generateScript = useGenerateScript();

  const [selectedProject, setSelectedProject] = useState<YouTubeScriptProject | null>(null);
  const [lastBrief, setLastBrief] = useState<ScriptBrief | null>(null);

  const projects = projectsQuery.data ?? [];
  const brandVoices = brandVoicesQuery.data ?? [];
  const articles: readonly NewsArticle[] = searchNews.data ?? [];

  function handleCreateProject(input: Omit<CreateProjectInput, "userId">): void {
    if (userId === null) {
      return;
    }
    const payload: CreateProjectInput = { ...input, userId };
    createProject.mutate(payload, {
      onSuccess: (project) => {
        setSelectedProject(project);
        notify.success("Project created");
      },
      onError: (error) => {
        notify.danger("Unable to create project", { description: messageFor(error) });
      },
    });
  }

  function handleSearch(input: NewsSearchInput): void {
    searchNews.mutate(input, {
      onError: (error) => {
        notify.danger("Unable to fetch news", { description: messageFor(error) });
      },
    });
  }

  function handleGenerate(brief: ScriptBrief): void {
    if (selectedProject === null) {
      return;
    }
    setLastBrief(brief);
    generateScript.mutate(
      {
        newsArticle: brief.newsArticle,
        scriptType: brief.scriptType,
        niche: selectedProject.niche,
        angle: brief.angle === "" ? null : brief.angle,
        targetDuration: brief.targetDuration,
        brandVoiceId: selectedProject.brand_voice_id,
        projectId: selectedProject.id,
      },
      {
        onSuccess: () => {
          notify.success("Script generated");
        },
      },
    );
  }

  function handleRetry(): void {
    if (lastBrief !== null) {
      handleGenerate(lastBrief);
    }
  }

  async function handleCopy(): Promise<void> {
    const result = generateScript.data;
    if (!result) {
      return;
    }
    try {
      await navigator.clipboard.writeText(result.script);
      notify.success("Script copied");
    } catch {
      notify.danger("Unable to copy script");
    }
  }

  function renderResult(): ReactElement {
    if (generateScript.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageFor(generateScript.error)}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <NewsJackingResult
        isPending={generateScript.isPending}
        result={generateScript.data ?? null}
        onCopy={() => {
          void handleCopy();
        }}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="nj-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <VideoCameraIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="nj-heading" className="text-2xl font-semibold tracking-tight">
            News-Jacking YouTube
          </h1>
          <p className="text-muted-foreground">
            Turn trending news into YouTube scripts in your brand voice.
          </p>
        </div>
      </header>

      {selectedProject !== null && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          Working on <span className="font-medium text-foreground">{selectedProject.project_name}</span>
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <NewsJackingForm
          userId={userId}
          brandVoices={brandVoices}
          articles={articles}
          isCreating={createProject.isPending}
          isSearching={searchNews.isPending}
          isGenerating={generateScript.isPending}
          niche={selectedProject?.niche ?? ""}
          hasProject={selectedProject !== null}
          onCreateProject={handleCreateProject}
          onSearch={handleSearch}
          onGenerate={handleGenerate}
        />
        <div aria-live="polite">{renderResult()}</div>
      </div>

      {projects.length > 0 && selectedProject === null && (
        <p className="text-sm text-muted-foreground">
          You have {projects.length.toString()} saved project(s). Create a new one above to begin.
        </p>
      )}
    </section>
  );
}
