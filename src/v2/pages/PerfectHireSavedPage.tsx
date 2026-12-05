/**
 * @file Perfect Hire saved page: the signed-in user's saved hire packages.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It owns the idle/loading/error+Retry/empty/success lifecycle
 * around the presentational saved list, and navigates to a posting's results via
 * an ABSOLUTE path built from V2_BASE. Auth is enforced by the route's
 * RequireAuth wrapper; the user id comes from the auth facade.
 */
import { BookmarkIcon } from "@heroicons/react/24/outline";
import { type ReactElement } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/shared/auth";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { SavedHireList } from "@/v2/features/perfect-hire/SavedHireList";
import {
  useDeleteHirePosting,
  useHirePostings,
} from "@/v2/features/perfect-hire/usePerfectHire";

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the saved hire packages (list + view/delete actions). */
export function PerfectHireSavedPage(): ReactElement {
  const { user } = useAuth();
  const navigate = useNavigate();
  const postings = useHirePostings(user?.id);
  const remove = useDeleteHirePosting(user?.id);

  function handleView(id: string): void {
    void navigate(`${V2_BASE}/tools/perfect-hire/results/${id}`);
  }

  function handleDelete(id: string): void {
    remove.mutate(id, {
      onSuccess: () => {
        notify.success("Package deleted", { description: "Your hire package was removed." });
      },
      onError: () => {
        notify.danger("Delete failed", { description: "Could not delete the package." });
      },
    });
  }

  function renderBody(): ReactElement {
    if (postings.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="saved-loading"
        >
          <p className="text-sm text-muted-foreground">Loading your saved packages…</p>
        </div>
      );
    }
    if (postings.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(postings.error)}</p>
          <button
            type="button"
            onClick={() => {
              void postings.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    if (postings.data.length === 0) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card p-12 text-center text-card-foreground">
          <p className="text-sm font-medium text-foreground">No saved packages yet</p>
          <p className="text-sm text-muted-foreground">
            Create your first perfect hire package to see it saved here.
          </p>
          <button
            type="button"
            onClick={() => {
              void navigate(`${V2_BASE}/tools/perfect-hire`);
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Create your first package
          </button>
        </div>
      );
    }
    return (
      <SavedHireList
        postings={postings.data}
        isDeleting={remove.isPending}
        onView={handleView}
        onDelete={handleDelete}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ph-saved-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <BookmarkIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="ph-saved-heading" className="text-2xl font-semibold tracking-tight">
            Saved Hire Packages
          </h1>
          <p className="text-muted-foreground">Revisit and manage packages you&apos;ve generated.</p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
