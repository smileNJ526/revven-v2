/**
 * @file Funnel Blueprint tool page: setup wizard + generated blueprint.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: it owns the request lifecycle (create + generate mutations,
 * project/section queries), renders the idle/loading/error/success states around
 * the presentational wizard and result, and performs the PDF export side effect.
 * Auth is enforced by the route's RequireAuth wrapper; the tool is further gated
 * on the user's Beast/admin entitlement.
 */
import { MapIcon } from "@heroicons/react/24/outline";
import jsPDF from "jspdf";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { useAuth } from "@/shared/auth";
import { ApiError } from "@/v2/api/errors";
import { FunnelForm } from "@/v2/features/funnel-blueprint/FunnelForm";
import { FunnelResult } from "@/v2/features/funnel-blueprint/FunnelResult";
import type { CreateProjectInput, FunnelProject } from "@/v2/features/funnel-blueprint/api";
import { GENERATION_STEPS, GENERATION_STEP_INTERVAL_MS } from "@/v2/features/funnel-blueprint/constants";
import {
  useCompetitors,
  useCreateProject,
  useEntitlement,
  useGenerateBlueprint,
  useProject,
  useSections,
} from "@/v2/features/funnel-blueprint/useFunnelBlueprint";

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Renders the Funnel Blueprint tool (wizard + blueprint states). */
export function FunnelBlueprintPage(): ReactElement {
  const { user } = useAuth();
  const userId = user?.id;

  const entitlement = useEntitlement(userId);
  const competitors = useCompetitors(userId);
  const create = useCreateProject(userId ?? "");
  const generate = useGenerateBlueprint();

  const [projectId, setProjectId] = useState<string | null>(null);
  const [lastProject, setLastProject] = useState<FunnelProject | null>(null);
  const [progressIndex, setProgressIndex] = useState(0);

  const isGenerating = create.isPending || generate.isPending;
  const project = useProject(generate.isSuccess ? projectId : null);
  const sections = useSections(projectId, generate.isSuccess && project.data?.status === "completed");

  // Advance the estimated progress labels while a blueprint is generating.
  useEffect(() => {
    if (!isGenerating) {
      setProgressIndex(0);
      return;
    }
    const id = setInterval(() => {
      setProgressIndex((index) => Math.min(index + 1, GENERATION_STEPS.length - 1));
    }, GENERATION_STEP_INTERVAL_MS);
    return () => {
      clearInterval(id);
    };
  }, [isGenerating]);

  const generateRef = useRef(generate);
  generateRef.current = generate;

  function handleSubmit(input: CreateProjectInput): void {
    create.mutate(input, {
      onSuccess: (createdProject) => {
        setProjectId(createdProject.id);
        setLastProject(createdProject);
        generateRef.current.mutate(createdProject);
      },
    });
  }

  function handleRetry(): void {
    if (lastProject !== null) {
      generate.mutate(lastProject);
    }
  }

  function handleExport(): void {
    const completed = project.data;
    const rows = sections.data;
    if (completed === null || completed === undefined || rows === undefined) {
      return;
    }
    const pdf = new jsPDF();
    let yPos = 20;
    pdf.setFontSize(20);
    pdf.text(completed.name, 20, yPos);
    yPos += 10;
    pdf.setFontSize(12);
    pdf.text(completed.business_name ?? "", 20, yPos);
    yPos += 20;
    pdf.setFontSize(16);
    pdf.text("Executive Summary", 20, yPos);
    yPos += 10;
    pdf.setFontSize(10);
    const summaryLines = pdf.splitTextToSize(completed.executive_summary ?? "", 170) as string[];
    pdf.text(summaryLines, 20, yPos);
    pdf.save(`${completed.name}-blueprint.pdf`);
  }

  function renderResult(): ReactElement {
    if (generate.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(generate.error)}</p>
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
    if (create.isError) {
      return (
        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(create.error)}</p>
        </div>
      );
    }
    return (
      <FunnelResult
        isGenerating={isGenerating}
        progressIndex={progressIndex}
        isLoadingSections={generate.isSuccess && sections.data === undefined}
        project={generate.isSuccess ? (project.data ?? null) : null}
        sections={sections.data ?? null}
        onExport={handleExport}
      />
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="fb-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <MapIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="fb-heading" className="text-2xl font-semibold tracking-tight">
            Funnel Blueprint
          </h1>
          <p className="text-muted-foreground">
            Turn competitor intel into a data-driven funnel plan.
          </p>
        </div>
      </header>

      {entitlement.isPending ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : entitlement.isError ? (
        <div className="rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(entitlement.error)}</p>
        </div>
      ) : !entitlement.data.entitled ? (
        <div className="flex flex-col items-start gap-2 rounded-lg border bg-card p-6 text-card-foreground">
          <h2 className="text-base font-semibold">Beast feature</h2>
          <p className="text-sm text-muted-foreground">
            Funnel Blueprint is exclusive to Beast tier members. It analyzes competitor
            funnels, emails, and offers to generate a data-driven funnel plan.
          </p>
        </div>
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <FunnelForm
            competitors={competitors.data ?? []}
            isLoadingCompetitors={competitors.isPending}
            isPending={isGenerating}
            onSubmit={handleSubmit}
            onCancel={() => {
              setProjectId(null);
            }}
          />
          <div aria-live="polite">{renderResult()}</div>
        </div>
      )}
    </section>
  );
}
