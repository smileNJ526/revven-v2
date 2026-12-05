/**
 * @file Persona Generator tool page: brief form + generated personas.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the multi-step request lifecycle (three sequential
 * generate calls, then an auto-save), renders the idle/loading/error/success
 * states around the presentational form and result, and performs the copy +
 * download side effects. Auth is enforced by the route's RequireAuth wrapper.
 */
import { UsersIcon } from "@heroicons/react/24/outline";
import { useCallback, useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { PersonaForm } from "@/v2/features/persona-generator/PersonaForm";
import { PersonaResult } from "@/v2/features/persona-generator/PersonaResult";
import type { PersonaInput } from "@/v2/features/persona-generator/api";
import { generatePersona, savePersonaProject } from "@/v2/features/persona-generator/api";
import { PERSONA_COUNT } from "@/v2/features/persona-generator/constants";

/** Turns any thrown value into a human-readable message. */
function toMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message !== "") {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

/** Renders the Persona Generator (form + result states). */
export function PersonaGeneratorPage(): ReactElement {
  const { user } = useAuth();
  const [content, setContent] = useState("");
  const [currentPersona, setCurrentPersona] = useState(0);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastInput, setLastInput] = useState<PersonaInput | null>(null);

  const runGeneration = useCallback(
    async (input: PersonaInput): Promise<void> => {
      setIsPending(true);
      setError(null);
      setContent("");
      setCurrentPersona(0);

      let combined = "";
      try {
        for (let number = 1; number <= PERSONA_COUNT; number += 1) {
          setCurrentPersona(number);
          const result = await generatePersona(input, number, combined || undefined);
          combined += (combined === "" ? "" : "\n\n") + result.personas;
          setContent(combined);
        }
        setCurrentPersona(0);

        if (user?.id) {
          try {
            await savePersonaProject(user.id, input, combined);
          } catch {
            notify.warning("Personas generated but not saved", {
              description: "Copy them now — they may not persist after leaving this page.",
            });
          }
        }
        notify.success("Personas generated", {
          description: `${PERSONA_COUNT.toString()} customer personas are ready.`,
        });
      } catch (caught: unknown) {
        setContent("");
        setCurrentPersona(0);
        setError(toMessage(caught));
      } finally {
        setIsPending(false);
      }
    },
    [user?.id],
  );

  function handleGenerate(input: PersonaInput): void {
    setLastInput(input);
    void runGeneration(input);
  }

  function handleRetry(): void {
    if (lastInput !== null) {
      void runGeneration(lastInput);
    }
  }

  function handleCopyAll(): void {
    void navigator.clipboard
      .writeText(content)
      .then(() => {
        notify.success("Copied to clipboard", {
          description: "All personas were copied.",
        });
      })
      .catch(() => {
        notify.danger("Copy failed", { description: "Could not copy to the clipboard." });
      });
  }

  function handleDownload(): void {
    const slug =
      lastInput?.industry.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") ?? "";
    const fileName = `customer-personas-${slug === "" ? "export" : slug}.txt`;
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  }

  function renderResult(): ReactElement {
    if (error !== null) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{error}</p>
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
      <PersonaResult
        isPending={isPending}
        content={content}
        currentPersona={currentPersona}
        onCopyAll={handleCopyAll}
        onDownload={handleDownload}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="pg-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <UsersIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="pg-heading" className="text-2xl font-semibold tracking-tight">
            Persona Generator
          </h1>
          <p className="text-muted-foreground">
            Generate detailed buyer personas from your business details.
          </p>
        </div>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <PersonaForm isPending={isPending} onGenerate={handleGenerate} />
        <div aria-live="polite">{renderResult()}</div>
      </div>
    </section>
  );
}
