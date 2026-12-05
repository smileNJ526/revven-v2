/**
 * @file Competitor Intelligence competitor management page.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. Lists competitors with a client-side name/industry search,
 * add/edit via {@link CompetitorFormDialog}, and confirm-then-delete via
 * {@link useDeleteCompetitor}. It also renders the {@link CompetitorLeaderboard}
 * below the list. It owns the loading/error+Retry/empty/success lifecycle. Auth
 * is enforced by the route's RequireAuth wrapper; the user id comes from the
 * auth facade.
 */
import {
  ArrowLeftIcon,
  MagnifyingGlassIcon,
  PencilIcon,
  PlusIcon,
  RssIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useMemo, useState, type ReactElement } from "react";
import { Link } from "react-router";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import type { Competitor } from "@/v2/features/competitor-intelligence/api";
import { CompetitorFormDialog } from "@/v2/features/competitor-intelligence/CompetitorFormDialog";
import { CompetitorLeaderboard } from "@/v2/features/competitor-intelligence/CompetitorLeaderboard";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import {
  useCompetitors,
  useDeleteCompetitor,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the competitor management list + leaderboard. */
export function CompetitorsListPage(): ReactElement {
  const { user } = useAuth();
  const competitors = useCompetitors(user?.id);
  const remove = useDeleteCompetitor(user?.id);

  const [query, setQuery] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<Competitor | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Competitor | null>(null);

  const data = competitors.data;
  const list = useMemo<readonly Competitor[]>(() => data ?? [], [data]);
  const filtered = useMemo<readonly Competitor[]>(() => {
    const term = query.trim().toLowerCase();
    if (term === "") {
      return list;
    }
    return list.filter((competitor) => {
      const name = competitor.name.toLowerCase();
      const industry = (competitor.industry ?? "").toLowerCase();
      return name.includes(term) || industry.includes(term);
    });
  }, [list, query]);

  function openAdd(): void {
    setEditing(null);
    setIsFormOpen(true);
  }

  function openEdit(competitor: Competitor): void {
    setEditing(competitor);
    setIsFormOpen(true);
  }

  function confirmDelete(): void {
    if (deleteTarget === null) {
      return;
    }
    const target = deleteTarget;
    remove.mutate(target.id, {
      onSuccess: () => {
        notify.success("Competitor deleted", { description: `${target.name} was removed.` });
        setDeleteTarget(null);
      },
      onError: (error) => {
        notify.danger("Delete failed", { description: errorMessage(error) });
        setDeleteTarget(null);
      },
    });
  }

  function renderBody(): ReactElement {
    if (competitors.isPending) {
      return (
        <div
          className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-card p-12 text-card-foreground"
          data-testid="ci-competitors-loading"
        >
          <p className="text-sm text-muted-foreground">Loading competitors…</p>
        </div>
      );
    }
    if (competitors.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{errorMessage(competitors.error)}</p>
          <button
            type="button"
            onClick={() => {
              void competitors.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }

    if (list.length === 0) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-card p-12 text-center text-card-foreground">
          <span
            aria-hidden="true"
            className="flex h-14 w-14 items-center justify-center rounded-lg bg-primary/10 text-primary"
          >
            <RssIcon className="h-7 w-7" />
          </span>
          <p className="text-base font-semibold text-foreground">Track your first competitor</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Add a competitor to start capturing their emails and analyzing their subject lines,
            cadence, and campaigns — all in one place.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PlusIcon aria-hidden="true" className="h-4 w-4" />
            Add your first competitor
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {list.length} {list.length === 1 ? "competitor" : "competitors"} tracked
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PlusIcon aria-hidden="true" className="h-4 w-4" />
              Add competitor
            </button>
          </div>
          <div className="relative">
            <MagnifyingGlassIcon
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="search"
              aria-label="Search competitors"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              placeholder="Search by name or industry..."
              className="w-full rounded-md border bg-background py-2 pl-10 pr-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border bg-card p-10 text-center text-card-foreground">
            <p className="font-medium text-foreground">No competitors match &ldquo;{query}&rdquo;</p>
            <p className="text-sm text-muted-foreground">Try a different name or industry.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
              }}
              className="mt-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear search
            </button>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" data-testid="ci-competitor-list">
            {filtered.map((competitor) => (
              <li
                key={competitor.id}
                className="flex flex-col gap-3 rounded-lg border bg-card p-4 text-card-foreground sm:flex-row sm:items-center sm:justify-between"
              >
                <Link
                  to={competitorIntelligencePaths.competitor(competitor.id)}
                  className="min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <p className="truncate font-semibold text-foreground">{competitor.name}</p>
                  {competitor.industry !== null && competitor.industry !== "" ? (
                    <p className="truncate text-xs text-muted-foreground">{competitor.industry}</p>
                  ) : null}
                  {competitor.monitoring_email !== "" ? (
                    <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                      {competitor.monitoring_email}
                    </p>
                  ) : null}
                </Link>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    aria-label={`Edit ${competitor.name}`}
                    onClick={() => {
                      openEdit(competitor);
                    }}
                    className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <PencilIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${competitor.name}`}
                    onClick={() => {
                      setDeleteTarget(competitor);
                    }}
                    className="rounded-md p-2 text-destructive transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <CompetitorLeaderboard competitors={list} />
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="ci-competitors-page-heading">
      <Link
        to={competitorIntelligencePaths.dashboard()}
        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeftIcon aria-hidden="true" className="h-4 w-4" />
        Back to dashboard
      </Link>

      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <RssIcon className="h-6 w-6" />
        </span>
        <div>
          <h1
            id="ci-competitors-page-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Competitors
          </h1>
          <p className="text-muted-foreground">
            Add, edit, and organize the competitors you track.
          </p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>

      <CompetitorFormDialog
        isOpen={isFormOpen}
        userId={user?.id}
        competitor={editing}
        onClose={() => {
          setIsFormOpen(false);
        }}
      />

      {deleteTarget !== null ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => {
            setDeleteTarget(null);
          }}
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ci-delete-title"
            className="w-full max-w-md rounded-lg border bg-card p-6 text-card-foreground shadow-lg"
            onClick={(event) => {
              event.stopPropagation();
            }}
          >
            <h2 id="ci-delete-title" className="text-lg font-semibold">
              Delete competitor
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Are you sure you want to delete {deleteTarget.name}? This will also remove all
              associated emails and analysis.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                }}
                className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={remove.isPending}
                className="inline-flex items-center justify-center rounded-md bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground shadow-sm transition-colors hover:bg-destructive/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
              >
                {remove.isPending ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
