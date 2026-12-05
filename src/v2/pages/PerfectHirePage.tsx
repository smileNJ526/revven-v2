/**
 * @file Perfect Hire tool page: brief form + generated/loaded hire package.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It backs TWO routes with ONE component: "tools/perfect-hire"
 * (search form + live results) and "tools/perfect-hire/results/:id" (loads a
 * saved posting via the `:id` route param). It owns the idle/loading/error+Retry/
 * success lifecycle around the presentational form and result. Auth is enforced
 * by the route's RequireAuth wrapper.
 */
import { UsersIcon } from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { useNavigate, useParams } from "react-router";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { PerfectHireForm } from "@/v2/features/perfect-hire/PerfectHireForm";
import { PerfectHireResult } from "@/v2/features/perfect-hire/PerfectHireResult";
import type { HirePackageContent, PerfectHireInput } from "@/v2/features/perfect-hire/api";
import { HIRE_SECTIONS } from "@/v2/features/perfect-hire/constants";
import {
  useGenerateHirePosting,
  useHirePosting,
} from "@/v2/features/perfect-hire/usePerfectHire";

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

function packageAsText(content: HirePackageContent): string {
  return HIRE_SECTIONS.map(
    (section) => `${section.title.toUpperCase()}\n\n${content[section.key]}`,
  ).join("\n\n\n");
}

/** Renders the Perfect Hire tool (form + result / saved-result-by-id states). */
export function PerfectHirePage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const generate = useGenerateHirePosting();
  const posting = useHirePosting(id);
  const [lastInput, setLastInput] = useState<PerfectHireInput | null>(null);

  function handleSubmit(input: PerfectHireInput): void {
    setLastInput(input);
    generate.mutate(input, {
      onSuccess: (result) => {
        void navigate(`${V2_BASE}/tools/perfect-hire/results/${result.postingId}`);
      },
    });
  }

  function handleRetryGenerate(): void {
    if (lastInput) {
      generate.mutate(lastInput, {
        onSuccess: (result) => {
          void navigate(`${V2_BASE}/tools/perfect-hire/results/${result.postingId}`);
        },
      });
    }
  }

  function handleStartOver(): void {
    void navigate(`${V2_BASE}/tools/perfect-hire`);
  }

  function handleViewSaved(): void {
    void navigate(`${V2_BASE}/tools/perfect-hire/saved`);
  }

  async function handleCopyAll(content: HirePackageContent): Promise<void> {
    try {
      await navigator.clipboard.writeText(packageAsText(content));
      notify.success("Copied to clipboard", { description: "The full package was copied." });
    } catch {
      notify.danger("Couldn't copy", { description: "Copy the sections manually instead." });
    }
  }

  function renderBody(): ReactElement {
    // results/:id — load and render a saved posting.
    if (id !== undefined) {
      if (posting.isPending) {
        return (
          <div
            className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
            data-testid="perfect-hire-loading"
          >
            <p className="text-sm text-muted-foreground">Loading your hire package…</p>
          </div>
        );
      }
      if (posting.isError || posting.data.content === null) {
        const message = posting.isError
          ? errorMessage(posting.error)
          : "Failed to load your hire posting. Please try again.";
        return (
          <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
            <p className="text-sm font-medium text-destructive">{message}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  void posting.refetch();
                }}
                className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleStartOver}
                className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Start over
              </button>
            </div>
          </div>
        );
      }
      const content = posting.data.content;
      return (
        <PerfectHireResult
          content={content}
          onCopyAll={() => {
            void handleCopyAll(content);
          }}
          onStartOver={handleStartOver}
          onViewSaved={handleViewSaved}
        />
      );
    }

    // Search route — show the brief form (+ generation error/retry).
    if (generate.isError) {
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
            <p className="text-sm font-medium text-destructive">{errorMessage(generate.error)}</p>
            <button
              type="button"
              onClick={handleRetryGenerate}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Retry
            </button>
          </div>
          <PerfectHireForm isPending={generate.isPending} onSubmit={handleSubmit} />
        </div>
      );
    }
    return <PerfectHireForm isPending={generate.isPending} onSubmit={handleSubmit} />;
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ph-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <UsersIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ph-heading" className="text-2xl font-semibold tracking-tight">
            Perfect Hire
          </h1>
          <p className="text-muted-foreground">
            Go from &quot;I need help&quot; to a complete hiring package.
          </p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
