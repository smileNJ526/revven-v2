/**
 * @file My Emails setup wizard: a three-step flow that configures email
 *   benchmarking (tracking method, competitors, forwarding address).
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It owns the local wizard step + selection state and, on the
 * final step, persists the comparison settings via the save mutation, surfacing
 * the real backend error on failure and navigating to the My Emails dashboard on
 * success. Faithful port of the v1 MyEmailsSetup screen re-themed to v2 tokens.
 * Auth is enforced by the route's RequireAuth wrapper; the user id comes from the
 * auth facade.
 */
import {
  ClipboardDocumentCheckIcon,
  ClipboardDocumentIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
} from "@heroicons/react/24/outline";
import { useState, type ReactElement } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { competitorIntelligencePaths } from "@/v2/features/competitor-intelligence/paths";
import {
  useCompetitors,
  useSaveComparisonSettings,
} from "@/v2/features/competitor-intelligence/useCompetitorIntelligence";

type IngestMethod = "forwarding" | "manual";

const METHOD_OPTIONS: readonly {
  readonly value: IngestMethod;
  readonly title: string;
  readonly description: string;
}[] = [
  {
    value: "forwarding",
    title: "Email forwarding (easiest)",
    description: "Forward your sent emails to a unique address we'll generate for you.",
  },
  {
    value: "manual",
    title: "Manual upload",
    description: "Copy/paste your emails when you want feedback.",
  },
];

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the three-step My Emails benchmarking setup wizard. */
export function MyEmailsSetupPage(): ReactElement {
  const { user } = useAuth();
  const navigate = useNavigate();
  const competitors = useCompetitors(user?.id);
  const save = useSaveComparisonSettings(user?.id);

  const [step, setStep] = useState(0);
  const [ingestMethod, setIngestMethod] = useState<IngestMethod>("forwarding");
  const [selectedIds, setSelectedIds] = useState<readonly string[]>([]);
  const [copied, setCopied] = useState(false);

  const forwardingEmail = `user-${user?.id ?? "unknown"}@revven.app`;

  function toggleCompetitor(id: string): void {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  async function handleCopyEmail(): Promise<void> {
    try {
      await navigator.clipboard.writeText(forwardingEmail);
      setCopied(true);
      notify.success("Copied!", { description: "Email address copied to clipboard." });
      window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      notify.danger("Couldn't copy", { description: "Copy the address manually instead." });
    }
  }

  function handleSave(): void {
    save.mutate(
      {
        comparisonEnabled: true,
        myEmailAddress: ingestMethod === "forwarding" ? forwardingEmail : "",
        ingestMethod,
        selectedCompetitorIds: selectedIds,
      },
      {
        onSuccess: () => {
          notify.success("Setup complete!", { description: "Email benchmarking is now enabled." });
          void navigate(competitorIntelligencePaths.myEmails());
        },
        onError: (error) => {
          notify.danger("Setup failed", { description: errorMessage(error) });
        },
      },
    );
  }

  function renderStepOne(): ReactElement {
    return (
      <div className="flex flex-col gap-6 rounded-lg border bg-card p-6 text-card-foreground">
        <h2 className="text-lg font-semibold">Step 1: Choose your email input method</h2>
        <fieldset className="flex flex-col gap-3">
          <legend className="sr-only">Tracking method</legend>
          {METHOD_OPTIONS.map((option) => (
            <label
              key={option.value}
              htmlFor={`method-${option.value}`}
              className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/50"
            >
              <input
                type="radio"
                id={`method-${option.value}`}
                name="ingest-method"
                value={option.value}
                checked={ingestMethod === option.value}
                onChange={() => {
                  setIngestMethod(option.value);
                }}
                className="mt-1 h-4 w-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="flex flex-col gap-0.5">
                <span className="font-semibold text-card-foreground">{option.title}</span>
                <span className="text-sm text-muted-foreground">{option.description}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setStep(1);
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  function renderStepTwo(): ReactElement {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Step 2: Select competitors to compare against</h2>
          <p className="text-sm text-muted-foreground">
            Choose which competitors you want to benchmark your emails against (select 2-5).
          </p>
        </div>

        {competitors.isPending ? (
          <div
            className="flex items-center justify-center rounded-lg border border-dashed bg-muted/40 p-10 text-center"
            data-testid="setup-competitors-loading"
          >
            <p className="text-sm text-muted-foreground">Loading competitors…</p>
          </div>
        ) : competitors.isError ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border p-4">
            <p className="text-sm font-medium text-destructive">
              {errorMessage(competitors.error)}
            </p>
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
        ) : competitors.data.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed bg-muted/40 p-10 text-center">
            <span
              aria-hidden="true"
              className="flex h-12 w-12 items-center justify-center rounded-lg bg-muted text-muted-foreground"
            >
              <EnvelopeIcon className="h-6 w-6" />
            </span>
            <p className="text-base font-semibold text-card-foreground">No competitors yet</p>
            <p className="max-w-sm text-sm text-muted-foreground">
              You need to add at least 2 competitors before setting up email benchmarking.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {competitors.data.map((competitor) => {
              const checked = selectedIds.includes(competitor.id);
              return (
                <li key={competitor.id}>
                  <label
                    htmlFor={`competitor-${competitor.id}`}
                    className="flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors hover:bg-muted/50"
                  >
                    <input
                      type="checkbox"
                      id={`competitor-${competitor.id}`}
                      checked={checked}
                      onChange={() => {
                        toggleCompetitor(competitor.id);
                      }}
                      className="mt-1 h-4 w-4 accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-semibold text-card-foreground">{competitor.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {(competitor.total_emails ?? 0).toString()} emails
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setStep(0);
            }}
            className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => {
              setStep(2);
            }}
            disabled={selectedIds.length < 2}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            Continue
          </button>
        </div>
      </div>
    );
  }

  function renderStepThree(): ReactElement {
    return (
      <div className="flex flex-col gap-4 rounded-lg border bg-card p-6 text-card-foreground">
        <h2 className="text-lg font-semibold">Step 3: Your unique forwarding email</h2>
        <p className="text-sm text-muted-foreground">Forward your sent emails to:</p>

        <div className="flex items-center gap-3 rounded-lg border bg-muted p-4">
          <EnvelopeIcon className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <code className="min-w-0 flex-1 break-all font-mono text-sm text-card-foreground">
            {forwardingEmail}
          </code>
          <button
            type="button"
            onClick={() => {
              void handleCopyEmail();
            }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {copied ? (
              <>
                <ClipboardDocumentCheckIcon className="h-4 w-4" aria-hidden="true" />
                Copied
              </>
            ) : (
              <>
                <ClipboardDocumentIcon className="h-4 w-4" aria-hidden="true" />
                Copy
              </>
            )}
          </button>
        </div>

        <div className="rounded-lg bg-muted/50 p-4">
          <h3 className="mb-2 font-semibold text-card-foreground">How to use</h3>
          <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
            <li>After sending an email to your list</li>
            <li>Forward that email to the address above</li>
            <li>We&apos;ll analyze it automatically</li>
            <li>Check back here for feedback (24hrs)</li>
          </ol>
        </div>

        {save.isError ? (
          <p className="text-sm font-medium text-destructive">{errorMessage(save.error)}</p>
        ) : null}

        <div className="flex justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setStep(1);
            }}
            className="inline-flex items-center justify-center rounded-md border px-4 py-2 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={save.isPending}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    );
  }

  function renderStep(): ReactElement {
    if (step === 0) {
      return renderStepOne();
    }
    if (step === 1) {
      return renderStepTwo();
    }
    return renderStepThree();
  }

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8" aria-labelledby="setup-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <Cog6ToothIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="setup-heading" className="text-2xl font-semibold tracking-tight">
            Set up email benchmarking
          </h1>
          <p className="text-muted-foreground">
            Get AI-powered feedback on your emails by comparing them to top competitors.
          </p>
        </div>
      </header>

      <p className="text-sm font-medium text-muted-foreground" aria-live="polite">
        Step {(step + 1).toString()} of 3
      </p>

      <div>{renderStep()}</div>
    </section>
  );
}
