/**
 * @file Coloring Book Generator tool page: a 5-step wizard (setup → cover →
 *   generate → preview → export) over the coloring-book feature slice.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page: owns the wizard phase, the working project, and uploaded
 * reference photos; orchestrates cover/page generation, preview edits, and PDF
 * export; and autosaves to the DB so a project can be resumed via `?project=<id>`.
 * All network work lives in the feature's api/hook; auth is enforced by the
 * route's RequireAuth wrapper.
 */
import { PaintBrushIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useRef, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { CoverStep } from "@/v2/features/coloring-book-generator/CoverStep";
import { ExportStep } from "@/v2/features/coloring-book-generator/ExportStep";
import {
  GenerateStep,
  type GenerationProgress,
} from "@/v2/features/coloring-book-generator/GenerateStep";
import { PreviewGrid } from "@/v2/features/coloring-book-generator/PreviewGrid";
import { SetupStep, type SetupValues } from "@/v2/features/coloring-book-generator/SetupStep";
import { StepIndicator } from "@/v2/features/coloring-book-generator/StepIndicator";
import type { CoverInput, CreateProjectInput } from "@/v2/features/coloring-book-generator/api";
import {
  COVER_STYLE,
  DEFAULT_GENERATION_MODE,
  DEFAULT_NUM_PAGES,
  DEFAULT_SIZE,
  DEFAULT_THEME,
  PHASES,
} from "@/v2/features/coloring-book-generator/constants";
import {
  buildOptimizedProject,
  fileToDataUrl,
} from "@/v2/features/coloring-book-generator/imageProcessing";
import {
  useColoringBookProject,
  useCompletedLoras,
  useConvertImageToColoringPage,
  useCreateColoringBookProject,
  useExportColoringBookPdf,
  useGenerateColoringBookCover,
  useGenerateColoringPage,
  useUpdateColoringBookProject,
} from "@/v2/features/coloring-book-generator/useColoringBookGenerator";
import type {
  BookSize,
  ColoringBookPhase,
  ColoringPage,
  GenerationMode,
} from "@/v2/features/coloring-book-generator/types";
import { useAuth } from "@/shared/auth";

/** The project as edited in the wizard (a saved draft adds an id in `projectId`). */
interface WorkingProject {
  title: string;
  authorName: string;
  theme: string;
  size: BookSize;
  numPages: number;
  generationMode: GenerationMode;
  loraUrl?: string;
  loraTriggerPhrase?: string;
  bookCoverUrl?: string;
  pages: ColoringPage[];
}

const INITIAL_PROJECT: WorkingProject = {
  title: "",
  authorName: "",
  theme: DEFAULT_THEME,
  size: DEFAULT_SIZE,
  numPages: DEFAULT_NUM_PAGES,
  generationMode: DEFAULT_GENERATION_MODE,
  pages: [],
};

function phaseIndex(phase: ColoringBookPhase): number {
  return PHASES.findIndex((entry) => entry.id === phase);
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong.";
}

function sortPages(pages: readonly ColoringPage[]): ColoringPage[] {
  return [...pages].sort((a, b) => a.pageNumber - b.pageNumber);
}

function upsertPage(pages: readonly ColoringPage[], page: ColoringPage): ColoringPage[] {
  const next = pages.filter((existing) => existing.pageNumber !== page.pageNumber);
  next.push(page);
  return sortPages(next);
}

function buildCoverInput(project: WorkingProject, directions: string): CoverInput {
  return {
    title: project.title,
    author: project.authorName,
    genre: `${project.theme} coloring book`,
    style: COVER_STYLE,
    ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
    ...(project.loraTriggerPhrase !== undefined
      ? { loraTriggerPhrase: project.loraTriggerPhrase }
      : {}),
    ...(directions !== "" ? { additionalDetails: directions } : {}),
  };
}

function fileNameFrom(title: string): string {
  const slug = title
    .trim()
    .replace(/[^\w\d]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return slug === "" ? "coloring-book" : slug;
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Renders the Coloring Book Generator wizard. */
export function ColoringBookGeneratorPage(): ReactElement {
  const { user } = useAuth();
  const userId = user?.id;
  const [searchParams, setSearchParams] = useSearchParams();
  const resumeId = searchParams.get("project") ?? undefined;
  const projectQuery = useColoringBookProject(resumeId);
  const lorasQuery = useCompletedLoras(userId);

  const [phase, setPhase] = useState<ColoringBookPhase>("setup");
  const [maxIndex, setMaxIndex] = useState(0);
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [project, setProject] = useState<WorkingProject>(INITIAL_PROJECT);
  const [uploadedImages, setUploadedImages] = useState<File[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [autoRunning, setAutoRunning] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [autoError, setAutoError] = useState<Error | null>(null);
  const [generatingPageNumber, setGeneratingPageNumber] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<Error | null>(null);

  // While a page-generation run is in flight, phase changes are locked so the
  // generation loop can't keep mutating/autosaving project state after the user
  // leaves the generate step. Cover generation uses its own mutation, not these
  // flags, so cover-step transitions stay unaffected.
  const generationInFlight = autoRunning || generatingPageNumber !== null;
  const generationInFlightRef = useRef(false);

  const createMutation = useCreateColoringBookProject();
  const coverMutation = useGenerateColoringBookCover();
  const generatePageMutation = useGenerateColoringPage();
  const convertMutation = useConvertImageToColoringPage();
  const exportMutation = useExportColoringBookPdf();
  const updateMutate = useUpdateColoringBookProject().mutate;
  const coverMutate = coverMutation.mutate;

  const goToPhase = useCallback((next: ColoringBookPhase): void => {
    if (generationInFlightRef.current) {
      return;
    }
    setPhase(next);
    setMaxIndex((previous) => Math.max(previous, phaseIndex(next)));
  }, []);

  // Keep the lock ref in sync so goToPhase (stable identity) reads the latest.
  useEffect(() => {
    generationInFlightRef.current = generationInFlight;
  }, [generationInFlight]);

  // Resume: hydrate the working project once the saved row loads.
  useEffect(() => {
    if (resumeId === undefined || hydrated) {
      return;
    }
    const data = projectQuery.data;
    if (data === undefined) {
      return;
    }
    setProject({
      title: data.title,
      authorName: data.authorName,
      theme: data.theme,
      size: data.size,
      numPages: data.numPages,
      generationMode: data.generationMode,
      loraUrl: data.loraUrl,
      loraTriggerPhrase: data.loraTriggerPhrase,
      bookCoverUrl: data.bookCoverUrl,
      pages: [...(data.pages ?? [])],
    });
    setProjectId(data.id);
    const resumePhase: ColoringBookPhase = (data.pages?.length ?? 0) > 0 ? "preview" : "cover";
    setPhase(resumePhase);
    setMaxIndex(phaseIndex(resumePhase));
    setHydrated(true);
  }, [resumeId, projectQuery.data, hydrated]);

  // Autosave the working project (debounced) once it has a row id.
  useEffect(() => {
    if (projectId === undefined) {
      return;
    }
    const handle = setTimeout(() => {
      updateMutate({
        id: projectId,
        patch: {
          title: project.title,
          authorName: project.authorName,
          theme: project.theme,
          numPages: project.numPages,
          size: project.size,
          generationMode: project.generationMode,
          loraUrl: project.loraUrl ?? null,
          loraTriggerPhrase: project.loraTriggerPhrase ?? null,
          bookCoverUrl: project.bookCoverUrl ?? null,
          pages: project.pages,
          status: phase,
        },
      });
    }, 800);
    return () => {
      clearTimeout(handle);
    };
  }, [project, phase, projectId, updateMutate]);

  const generateCover = useCallback(
    (directions: string): void => {
      coverMutate(buildCoverInput(project, directions), {
        onSuccess: (url) => {
          setProject((previous) => ({ ...previous, bookCoverUrl: url }));
          notify.success("Cover ready!");
        },
        onError: (error) => {
          notify.danger("Cover generation failed", { description: errorMessage(error) });
        },
      });
    },
    [coverMutate, project],
  );

  // Auto-generate a first cover the first time the cover step is shown.
  const coverAutoTriggered = useRef(false);
  useEffect(() => {
    if (phase !== "cover" || coverAutoTriggered.current) {
      return;
    }
    if ((project.bookCoverUrl ?? "") !== "" || project.title.trim() === "") {
      return;
    }
    coverAutoTriggered.current = true;
    generateCover("");
  }, [phase, project.bookCoverUrl, project.title, generateCover]);

  function handleSetupSubmit(values: SetupValues, images: File[]): void {
    setUploadedImages(images);
    setProject((previous) => ({
      ...previous,
      title: values.title,
      authorName: values.authorName,
      theme: values.theme,
      size: values.size,
      numPages: values.numPages,
      generationMode: values.generationMode,
      loraUrl: values.loraUrl,
      loraTriggerPhrase: values.loraTriggerPhrase,
    }));

    if (projectId !== undefined) {
      goToPhase("cover");
      return;
    }
    if (userId === undefined) {
      notify.danger("Please sign in to continue.");
      return;
    }

    const input: CreateProjectInput = {
      title: values.title,
      authorName: values.authorName,
      theme: values.theme,
      numPages: values.numPages,
      size: values.size,
      generationMode: values.generationMode,
      ...(values.loraUrl !== undefined ? { loraUrl: values.loraUrl } : {}),
      ...(values.loraTriggerPhrase !== undefined
        ? { loraTriggerPhrase: values.loraTriggerPhrase }
        : {}),
      status: "cover",
    };
    createMutation.mutate(
      { input, userId },
      {
        onSuccess: (id) => {
          setProjectId(id);
          // We already hold the freshly created project in local state, so skip
          // the resume-hydration path (which would refetch and clobber it) and
          // write the id into the URL so the autosaved draft survives reloads,
          // new tabs, and bookmarks instead of becoming an unreachable dead end.
          setHydrated(true);
          const nextParams = new URLSearchParams(searchParams);
          nextParams.set("project", id);
          setSearchParams(nextParams, { replace: true });
          goToPhase("cover");
        },
        onError: (error) => {
          notify.danger("Couldn't save your project", { description: errorMessage(error) });
        },
      },
    );
  }

  async function runAutomatic(): Promise<void> {
    if (autoRunning) {
      return;
    }
    setAutoError(null);
    setAutoRunning(true);
    const total = project.numPages;
    const working = sortPages(project.pages);
    const hasPage = (pageNumber: number): boolean =>
      working.some((page) => page.pageNumber === pageNumber);
    const commit = (page: ColoringPage): void => {
      const index = working.findIndex((existing) => existing.pageNumber === page.pageNumber);
      if (index >= 0) {
        working[index] = page;
      } else {
        working.push(page);
      }
      const snapshot = sortPages(working);
      setProject((previous) => ({ ...previous, pages: snapshot }));
    };

    try {
      let pageNumber = 1;
      for (const file of uploadedImages) {
        if (pageNumber > total) {
          break;
        }
        if (!hasPage(pageNumber)) {
          setProgress({ current: pageNumber, total });
          const dataUrl = await fileToDataUrl(file);
          const converted = await convertMutation.mutateAsync({
            imageUrl: dataUrl,
            ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
            ...(project.loraTriggerPhrase !== undefined
              ? { loraTriggerPhrase: project.loraTriggerPhrase }
              : {}),
          });
          commit({ pageNumber, imageUrl: converted.coloringPageUrl });
        }
        pageNumber += 1;
      }
      for (; pageNumber <= total; pageNumber += 1) {
        if (hasPage(pageNumber)) {
          continue;
        }
        setProgress({ current: pageNumber, total });
        const generated = await generatePageMutation.mutateAsync({
          theme: project.theme,
          pageNumber,
          totalPages: total,
          bookSize: project.size,
          ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
          ...(project.loraTriggerPhrase !== undefined
            ? { loraTriggerPhrase: project.loraTriggerPhrase }
            : {}),
        });
        commit({
          pageNumber,
          imageUrl: generated.imageUrl,
          ...(generated.prompt !== "" ? { prompt: generated.prompt } : {}),
        });
      }
      notify.success("All pages generated!");
    } catch (error) {
      setAutoError(error instanceof Error ? error : new Error("Generation failed."));
      notify.danger("Generation stopped", { description: errorMessage(error) });
    } finally {
      setProgress(null);
      setAutoRunning(false);
    }
  }

  async function handleGeneratePage(input: {
    pageNumber: number;
    description: string;
    file: File | null;
  }): Promise<void> {
    setGeneratingPageNumber(input.pageNumber);
    try {
      let newPage: ColoringPage;
      if (input.file !== null) {
        const dataUrl = await fileToDataUrl(input.file);
        const converted = await convertMutation.mutateAsync({
          imageUrl: dataUrl,
          ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
          ...(project.loraTriggerPhrase !== undefined
            ? { loraTriggerPhrase: project.loraTriggerPhrase }
            : {}),
        });
        newPage = { pageNumber: input.pageNumber, imageUrl: converted.coloringPageUrl };
      } else {
        const generated = await generatePageMutation.mutateAsync({
          theme: input.description !== "" ? input.description : project.theme,
          pageNumber: input.pageNumber,
          totalPages: project.numPages,
          bookSize: project.size,
          ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
          ...(project.loraTriggerPhrase !== undefined
            ? { loraTriggerPhrase: project.loraTriggerPhrase }
            : {}),
        });
        newPage = {
          pageNumber: input.pageNumber,
          imageUrl: generated.imageUrl,
          ...(generated.prompt !== "" ? { prompt: generated.prompt } : {}),
        };
      }
      setProject((previous) => ({ ...previous, pages: upsertPage(previous.pages, newPage) }));
      notify.success(`Page ${input.pageNumber.toString()} ready!`);
    } catch (error) {
      notify.danger("Page generation failed", { description: errorMessage(error) });
    } finally {
      setGeneratingPageNumber(null);
    }
  }

  function handleDeletePage(pageNumber: number): void {
    setProject((previous) => {
      const remaining = previous.pages
        .filter((page) => page.pageNumber !== pageNumber)
        .sort((a, b) => a.pageNumber - b.pageNumber)
        .map((page, index) => ({ ...page, pageNumber: index + 1 }));
      return { ...previous, pages: remaining, numPages: remaining.length };
    });
  }

  function handleRotatePage(pageNumber: number): void {
    setProject((previous) => ({
      ...previous,
      pages: previous.pages.map((page) =>
        page.pageNumber === pageNumber
          ? { ...page, rotation: ((page.rotation ?? 0) + 90) % 360 }
          : page,
      ),
    }));
  }

  async function handleExport(selected: readonly number[]): Promise<void> {
    setExportError(null);
    setExporting(true);
    try {
      const chosen = project.pages
        .filter((page) => selected.includes(page.pageNumber))
        .sort((a, b) => a.pageNumber - b.pageNumber);
      const optimized = await buildOptimizedProject({
        title: project.title,
        ...(project.bookCoverUrl !== undefined ? { bookCoverUrl: project.bookCoverUrl } : {}),
        pages: chosen,
      });
      const blob = await exportMutation.mutateAsync(optimized);
      downloadBlob(blob, `${fileNameFrom(project.title)}.pdf`);
      notify.success("PDF exported!");
    } catch (error) {
      setExportError(error instanceof Error ? error : new Error("Export failed."));
      notify.danger("Export failed", { description: errorMessage(error) });
    } finally {
      setExporting(false);
    }
  }

  function renderBody(): ReactElement {
    if (resumeId !== undefined && !hydrated) {
      if (projectQuery.isError) {
        return (
          <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
            <p className="text-sm font-medium text-destructive">
              {errorMessage(projectQuery.error)}
            </p>
            <button
              type="button"
              onClick={() => {
                void projectQuery.refetch();
              }}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Retry
            </button>
          </div>
        );
      }
      return (
        <div className="flex items-center justify-center rounded-lg border bg-card p-12 text-card-foreground">
          <p className="text-sm text-muted-foreground">Loading your project…</p>
        </div>
      );
    }

    switch (phase) {
      case "setup":
        return (
          <SetupStep
            initial={{
              title: project.title,
              authorName: project.authorName,
              theme: project.theme,
              size: project.size,
              numPages: project.numPages,
              generationMode: project.generationMode,
              ...(project.loraUrl !== undefined ? { loraUrl: project.loraUrl } : {}),
              ...(project.loraTriggerPhrase !== undefined
                ? { loraTriggerPhrase: project.loraTriggerPhrase }
                : {}),
            }}
            loras={lorasQuery.data ?? []}
            lorasLoading={lorasQuery.isLoading}
            isBusy={createMutation.isPending}
            onSubmit={handleSetupSubmit}
          />
        );
      case "cover":
        return (
          <CoverStep
            coverUrl={project.bookCoverUrl}
            isGenerating={coverMutation.isPending}
            error={coverMutation.error}
            onGenerate={generateCover}
            onContinue={() => {
              goToPhase("generate");
            }}
            onSkip={() => {
              goToPhase("generate");
            }}
            onBack={() => {
              goToPhase("setup");
            }}
          />
        );
      case "generate":
        return (
          <GenerateStep
            mode={project.generationMode}
            numPages={project.numPages}
            pages={project.pages}
            isRunning={autoRunning}
            progress={progress}
            error={autoError}
            onGenerateAll={() => {
              void runAutomatic();
            }}
            generatingPageNumber={generatingPageNumber}
            onGeneratePage={(input) => {
              void handleGeneratePage(input);
            }}
            onContinue={() => {
              goToPhase("preview");
            }}
            onBack={() => {
              goToPhase("cover");
            }}
          />
        );
      case "preview":
        return (
          <PreviewGrid
            coverUrl={project.bookCoverUrl}
            pages={project.pages}
            onDelete={handleDeletePage}
            onRotate={handleRotatePage}
            onBack={() => {
              goToPhase("generate");
            }}
            onContinue={() => {
              goToPhase("export");
            }}
          />
        );
      case "export":
        return (
          <ExportStep
            title={project.title}
            coverUrl={project.bookCoverUrl}
            pages={project.pages}
            isExporting={exporting}
            error={exportError}
            onExport={(selected) => {
              void handleExport(selected);
            }}
            onBack={() => {
              goToPhase("preview");
            }}
          />
        );
    }
  }

  const reachable = PHASES.slice(0, maxIndex + 1).map((entry) => entry.id);
  const showWizard = !(resumeId !== undefined && !hydrated);

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="cb-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <PaintBrushIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="cb-heading" className="text-2xl font-semibold tracking-tight">
            Coloring Book Generator
          </h1>
          <p className="text-muted-foreground">
            Turn a theme or your own photos into a printable coloring book.
          </p>
        </div>
      </header>

      <div className="mx-auto w-full max-w-3xl">
        {showWizard ? (
          <div className="mb-8">
            <StepIndicator
              current={phase}
              reachable={reachable}
              onSelect={generationInFlight ? undefined : goToPhase}
            />
          </div>
        ) : null}
        <div aria-live="polite">{renderBody()}</div>
      </div>
    </section>
  );
}
