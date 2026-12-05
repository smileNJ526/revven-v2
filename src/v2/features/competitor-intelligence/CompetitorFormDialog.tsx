/**
 * @file Competitor Intelligence add/edit competitor dialog.
 * @layer feature:competitor-intelligence (components)
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * A themed, accessible modal (inline overlay so design tokens apply — see the
 * portal caveat in ARCHITECTURE.md §9) backing BOTH add and edit. On add it
 * calls {@link useCreateCompetitor} and previews the auto-generated monitoring
 * email via {@link generateMonitoringEmail}; on edit it calls
 * {@link useUpdateCompetitor}. Real backend messages are surfaced inline.
 */
import { XMarkIcon } from "@heroicons/react/24/outline";
import { useEffect, useMemo, useState, type SubmitEvent, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { generateMonitoringEmail, type Competitor } from "./api";
import {
  useCreateCompetitor,
  useUpdateCompetitor,
} from "./useCompetitorIntelligence";

/** Props for {@link CompetitorFormDialog}. */
export interface CompetitorFormDialogProps {
  /** Whether the dialog is visible. */
  isOpen: boolean;
  /** The signed-in user's id (owner of new competitors). */
  userId: string | undefined;
  /** When set, the dialog edits this competitor; otherwise it adds a new one. */
  competitor?: Competitor | null;
  /** Dismisses the dialog. */
  onClose: () => void;
  /** Called after a successful create/update. */
  onSuccess?: () => void;
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Add/edit competitor modal. Renders nothing when closed. */
export function CompetitorFormDialog({
  isOpen,
  userId,
  competitor,
  onClose,
  onSuccess,
}: CompetitorFormDialogProps): ReactElement | null {
  const isEdit = competitor !== null && competitor !== undefined;
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [website, setWebsite] = useState("");
  const [notes, setNotes] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const create = useCreateCompetitor(userId);
  const update = useUpdateCompetitor(userId);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    if (competitor !== null && competitor !== undefined) {
      setName(competitor.name);
      setIndustry(competitor.industry ?? "");
      setWebsite(competitor.website ?? "");
      setNotes(competitor.notes ?? "");
    } else {
      setName("");
      setIndustry("");
      setWebsite("");
      setNotes("");
    }
    setValidationError(null);
    create.reset();
    update.reset();
    // Reset only when the target competitor or open state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, competitor]);

  const monitoringPreview = useMemo(() => {
    if (isEdit) {
      return competitor.monitoring_email;
    }
    // Deterministic-enough preview for a name; the service generates the final
    // address on create.
    return name.trim() !== "" ? generateMonitoringEmail(name) : "";
  }, [isEdit, competitor, name]);

  if (!isOpen) {
    return null;
  }

  const isPending = create.isPending || update.isPending;
  const mutationError = create.isError
    ? errorMessage(create.error)
    : update.isError
      ? errorMessage(update.error)
      : null;

  function handleSubmit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") {
      setValidationError("Competitor name is required.");
      return;
    }
    setValidationError(null);
    const input = { name: trimmed, industry, website, notes };

    if (isEdit) {
      update.mutate(
        { id: competitor.id, input },
        {
          onSuccess: () => {
            onSuccess?.();
            onClose();
          },
        },
      );
      return;
    }
    create.mutate(input, {
      onSuccess: () => {
        onSuccess?.();
        onClose();
      },
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ci-form-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border bg-card p-6 text-card-foreground shadow-lg"
        onClick={(event) => {
          event.stopPropagation();
        }}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 id="ci-form-title" className="text-xl font-semibold">
              {isEdit ? "Edit competitor" : "Add new competitor"}
            </h2>
            <p className="text-sm text-muted-foreground">
              Monitor a competitor&apos;s email marketing strategy.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="ci-name" className="text-sm font-medium text-foreground">
              Competitor name *
            </label>
            <input
              id="ci-name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
              }}
              placeholder="e.g., Competitor A"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ci-industry" className="text-sm font-medium text-foreground">
              Industry
            </label>
            <input
              id="ci-industry"
              value={industry}
              onChange={(event) => {
                setIndustry(event.target.value);
              }}
              placeholder="e.g., Online Business, Marketing"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ci-website" className="text-sm font-medium text-foreground">
              Website
            </label>
            <input
              id="ci-website"
              type="url"
              value={website}
              onChange={(event) => {
                setWebsite(event.target.value);
              }}
              placeholder="https://example.com"
              className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ci-notes" className="text-sm font-medium text-foreground">
              Notes
            </label>
            <textarea
              id="ci-notes"
              value={notes}
              onChange={(event) => {
                setNotes(event.target.value);
              }}
              placeholder="Any notes about this competitor..."
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="space-y-2 rounded-lg bg-muted p-4">
            <p className="text-sm font-medium text-foreground">Your monitoring email</p>
            <div className="rounded bg-background p-2 font-mono text-sm text-foreground">
              {monitoringPreview !== "" ? monitoringPreview : "Enter a name to preview"}
            </div>
            {!isEdit ? (
              <div className="space-y-1 text-sm text-muted-foreground">
                <p>Instructions:</p>
                <ol className="ml-2 list-inside list-decimal space-y-1">
                  <li>Use this email to sign up for their mailing list.</li>
                  <li>Their emails will auto-forward here.</li>
                  <li>We&apos;ll analyze everything automatically.</li>
                </ol>
              </div>
            ) : null}
          </div>

          {validationError !== null ? (
            <p className="text-sm font-medium text-destructive">{validationError}</p>
          ) : null}
          {mutationError !== null ? (
            <p className="text-sm font-medium text-destructive">{mutationError}</p>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
            >
              {isPending ? "Saving…" : isEdit ? "Update" : "Add competitor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
