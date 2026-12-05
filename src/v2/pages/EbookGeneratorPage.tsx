/**
 * @file Ebook Generator tool page: the guided wizard shell + landing.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It backs TWO routes with ONE component:
 * "tools/ebook-generator" (landing: start new + recent projects) and
 * "tools/ebook-generator/:id" (resume a saved project by route param). It owns
 * the full wizard lifecycle — draft state, generation mutations, the streaming
 * write step, debounced auto-save with flush-on-exit, and the export/translate/
 * share side effects. Auth is enforced by the route's RequireAuth wrapper.
 */
import { BookOpenIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useState, type ReactElement } from "react";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "@/shared/auth";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { BriefForm, type BriefPatch } from "@/v2/features/ebook-generator/BriefForm";
import { ChapterStreamingContainer } from "@/v2/features/ebook-generator/ChapterStreamingContainer";
import { CoverStep } from "@/v2/features/ebook-generator/CoverStep";
import { ExportShareStep } from "@/v2/features/ebook-generator/ExportShareStep";
import { ManuscriptStep } from "@/v2/features/ebook-generator/ManuscriptStep";
import { RecentProjectsList } from "@/v2/features/ebook-generator/RecentProjectsList";
import { StepIndicator } from "@/v2/features/ebook-generator/StepIndicator";
import { TableOfContentsStep } from "@/v2/features/ebook-generator/TableOfContentsStep";
import { TitleStep } from "@/v2/features/ebook-generator/TitleStep";
import type {
  ChapterContent,
  EbookDraft,
  TitleSuggestion,
  TocEntry,
} from "@/v2/features/ebook-generator/api";
import { CONTENT_POLICY_CODE } from "@/v2/features/ebook-generator/api";
import {
  DEFAULT_CHAPTERS,
  DEFAULT_LANGUAGE,
  DEFAULT_TONE,
  fileBaseFromTitle,
  normalizeSlug,
  type EbookStep,
  type ExportFormat,
} from "@/v2/features/ebook-generator/constants";
import {
  useDeleteProject,
  useEbookProject,
  useExportEbook,
  useGenerateCover,
  useGenerateTitles,
  useGenerateToc,
  useKnowledgeBases,
  usePublishShareLink,
  useRecentProjects,
  useSaveProject,
  useTranslateEbook,
  useUploadChapterImage,
} from "@/v2/features/ebook-generator/useEbookGenerator";
import { useEbookAutoSave } from "@/v2/features/ebook-generator/useEbookAutoSave";

/** Builds a fresh, unsaved draft. */
function emptyDraft(): EbookDraft {
  return {
    id: null,
    title: "",
    authorName: "",
    topic: "",
    targetAudience: "",
    tone: DEFAULT_TONE,
    language: DEFAULT_LANGUAGE,
    numChapters: DEFAULT_CHAPTERS,
    kbId: null,
    ctaEnabled: false,
    ctaText: "",
    ctaUrl: "",
    bookCoverUrl: null,
    tableOfContents: [],
    chapters: [],
    currentStep: "brief",
    status: "draft",
    shareSlug: null,
    allowDownload: false,
    isPublic: false,
    updatedAt: null,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

/** Renders the Ebook Generator (landing + guided wizard). */
export function EbookGeneratorPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const userId = user?.id;

  const [draft, setDraft] = useState<EbookDraft | null>(null);
  const [titleSuggestions, setTitleSuggestions] = useState<readonly TitleSuggestion[]>([]);
  const [exportingFormat, setExportingFormat] = useState<ExportFormat | null>(null);

  const project = useEbookProject(id);
  const recent = useRecentProjects(userId);
  const knowledgeBases = useKnowledgeBases(userId);
  const generateTitles = useGenerateTitles();
  const generateCover = useGenerateCover();
  const generateToc = useGenerateToc();
  const saveProject = useSaveProject(userId);
  const deleteProject = useDeleteProject(userId);
  const exportEbook = useExportEbook();
  const translateEbook = useTranslateEbook();
  const publishShare = usePublishShareLink();
  const uploadImage = useUploadChapterImage();

  // Adopt a project loaded via the :id route into local draft state (once).
  useEffect(() => {
    if (id !== undefined && project.data !== undefined && (draft === null || draft.id !== id)) {
      setDraft(project.data);
      setTitleSuggestions([]);
    }
  }, [id, project.data, draft]);

  // Reset to the landing view when navigating back to the base route.
  useEffect(() => {
    if (id === undefined && draft !== null && draft.id !== null) {
      setDraft(null);
    }
  }, [id, draft]);

  const patchDraft = useCallback((patch: Partial<EbookDraft>): void => {
    setDraft((current) => (current === null ? current : { ...current, ...patch }));
  }, []);

  const saveDraft = useCallback(
    (toSave: EbookDraft): Promise<string> => saveProject.mutateAsync(toSave),
    [saveProject],
  );

  const canSave =
    draft !== null && draft.title.trim() !== "" && draft.topic.trim() !== "" && userId !== undefined;

  const autoSave = useEbookAutoSave({
    draft: draft ?? emptyDraft(),
    canSave,
    save: saveDraft,
    onSaved: (savedId) => {
      setDraft((current) => (current === null ? current : { ...current, id: savedId }));
    },
  });

  function goToStep(step: EbookStep): void {
    patchDraft({ currentStep: step });
  }

  function handleStartNew(): void {
    setDraft(emptyDraft());
    setTitleSuggestions([]);
  }

  function handleResume(projectId: string): void {
    void navigate(`${V2_BASE}/tools/ebook-generator/${projectId}`);
  }

  function handleDelete(projectId: string): void {
    deleteProject.mutate(projectId, {
      onSuccess: () => {
        notify.success("Project deleted");
      },
      onError: (error) => {
        notify.danger("Couldn't delete", { description: errorMessage(error) });
      },
    });
  }

  function handleBriefChange(patch: BriefPatch): void {
    patchDraft(patch);
  }

  function handleGenerateTitles(): void {
    if (draft === null) {
      return;
    }
    generateTitles.mutate(
      {
        topic: draft.topic,
        targetAudience: draft.targetAudience,
        tone: draft.tone,
        language: draft.language,
      },
      {
        onSuccess: (result) => {
          setTitleSuggestions(result);
        },
        onError: (error) => {
          notify.danger("Couldn't generate titles", { description: errorMessage(error) });
        },
      },
    );
  }

  function handleGenerateCover(details: string): void {
    if (draft === null) {
      return;
    }
    generateCover.mutate(
      { title: draft.title, author: draft.authorName, additionalDetails: details },
      {
        onSuccess: (url) => {
          patchDraft({ bookCoverUrl: url });
        },
        onError: (error) => {
          const isPolicy = error instanceof ApiError && error.code === CONTENT_POLICY_CODE;
          notify.danger(isPolicy ? "Content policy issue" : "Couldn't generate cover", {
            description: errorMessage(error),
          });
        },
      },
    );
  }

  function handleGenerateToc(): void {
    if (draft === null) {
      return;
    }
    generateToc.mutate(
      {
        title: draft.title,
        topic: draft.topic,
        targetAudience: draft.targetAudience,
        tone: draft.tone,
        numChapters: draft.numChapters,
        language: draft.language,
      },
      {
        onSuccess: (toc) => {
          patchDraft({ tableOfContents: toc });
        },
        onError: (error) => {
          notify.danger("Couldn't generate contents", { description: errorMessage(error) });
        },
      },
    );
  }

  function handleTocChange(toc: readonly TocEntry[]): void {
    patchDraft({ tableOfContents: toc });
  }

  function handleChaptersChange(chapters: readonly ChapterContent[]): void {
    patchDraft({ chapters, status: "generating" });
  }

  function handleChaptersComplete(chapters: readonly ChapterContent[]): void {
    patchDraft({ chapters, status: "completed" });
  }

  function handleExport(format: ExportFormat): void {
    if (draft?.id === null || draft === null) {
      return;
    }
    const bookId = draft.id;
    setExportingFormat(format);
    exportEbook.mutate(
      { bookId, format },
      {
        onSuccess: (blob) => {
          const meta = { epub: ".epub", pdf: ".pdf", docx: ".docx", text: ".txt" }[format];
          triggerBlobDownload(blob, `${fileBaseFromTitle(draft.title)}${meta}`);
          notify.success("Download started");
        },
        onError: (error) => {
          notify.danger("Export failed", { description: errorMessage(error) });
        },
        onSettled: () => {
          setExportingFormat(null);
        },
      },
    );
  }

  function handleTranslate(language: string): void {
    if (draft?.id === null || draft === null) {
      return;
    }
    translateEbook.mutate(
      { bookId: draft.id, targetLanguage: language },
      {
        onSuccess: (result) => {
          notify.success("Translation ready", {
            description: `Created “${result.translatedTitle}”.`,
          });
          void navigate(`${V2_BASE}/tools/ebook-generator/${result.newBookId}`);
        },
        onError: (error) => {
          notify.danger("Translation failed", { description: errorMessage(error) });
        },
      },
    );
  }

  function handlePublishShare(slug: string): void {
    if (draft?.id === null || draft === null) {
      return;
    }
    const normalized = normalizeSlug(slug);
    if (normalized === "") {
      notify.warning("Enter a valid link", { description: "Use letters and numbers." });
      return;
    }
    publishShare.mutate(
      { bookId: draft.id, slug: normalized },
      {
        onSuccess: (savedSlug) => {
          patchDraft({ shareSlug: savedSlug, allowDownload: true });
          notify.success("Book published", { description: "Your public link is live." });
        },
        onError: (error) => {
          notify.danger("Couldn't publish", { description: errorMessage(error) });
        },
      },
    );
  }

  function handleUploadImage(file: File): Promise<string> {
    if (userId === undefined) {
      return Promise.reject(new ApiError("You must be signed in to upload images."));
    }
    return uploadImage.mutateAsync({ file, userId });
  }

  function renderLanding(): ReactElement {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col items-start gap-4 rounded-lg border bg-card p-8 text-card-foreground">
          <div>
            <h2 className="text-lg font-semibold">Start a new ebook</h2>
            <p className="text-sm text-muted-foreground">
              Go from an idea to a finished, shareable book — title, cover, chapters and all.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Create new ebook
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Recent projects</h2>
          {recent.isPending ? (
            <p className="text-sm text-muted-foreground">Loading your projects…</p>
          ) : recent.isError ? (
            <p className="text-sm text-destructive">{errorMessage(recent.error)}</p>
          ) : recent.data.length === 0 ? (
            <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
              No projects yet. Create your first ebook above.
            </p>
          ) : (
            <RecentProjectsList
              projects={recent.data}
              isDeleting={deleteProject.isPending}
              onResume={handleResume}
              onDelete={handleDelete}
            />
          )}
        </div>
      </div>
    );
  }

  function renderStep(activeDraft: EbookDraft): ReactElement {
    switch (activeDraft.currentStep) {
      case "brief":
        return (
          <BriefForm
            draft={activeDraft}
            knowledgeBases={knowledgeBases.data ?? []}
            onChange={handleBriefChange}
            onNext={() => {
              goToStep("title");
            }}
          />
        );
      case "title":
        return (
          <TitleStep
            title={activeDraft.title}
            suggestions={titleSuggestions}
            isGenerating={generateTitles.isPending}
            onGenerate={handleGenerateTitles}
            onTitleChange={(title) => {
              patchDraft({ title });
            }}
            onNext={() => {
              goToStep("cover");
            }}
            onBack={() => {
              goToStep("brief");
            }}
          />
        );
      case "cover":
        return (
          <CoverStep
            coverUrl={activeDraft.bookCoverUrl}
            isGenerating={generateCover.isPending}
            onGenerate={handleGenerateCover}
            onNext={() => {
              goToStep("toc");
            }}
            onBack={() => {
              goToStep("title");
            }}
          />
        );
      case "toc":
        return (
          <TableOfContentsStep
            toc={activeDraft.tableOfContents}
            isGenerating={generateToc.isPending}
            onGenerate={handleGenerateToc}
            onChange={handleTocChange}
            onNext={() => {
              goToStep("chapters");
            }}
            onBack={() => {
              goToStep("cover");
            }}
          />
        );
      case "chapters":
        return (
          <ChapterStreamingContainer
            draft={activeDraft}
            onChaptersChange={handleChaptersChange}
            onComplete={handleChaptersComplete}
            onContinue={() => {
              goToStep("manuscript");
            }}
          />
        );
      case "manuscript":
        return (
          <ManuscriptStep
            title={activeDraft.title}
            chapters={activeDraft.chapters}
            isUploading={uploadImage.isPending}
            onChaptersChange={(chapters) => {
              patchDraft({ chapters });
            }}
            onUploadImage={handleUploadImage}
            onNext={() => {
              goToStep("export");
            }}
            onBack={() => {
              goToStep("chapters");
            }}
          />
        );
      case "export":
        return (
          <ExportShareStep
            title={activeDraft.title}
            needsSave={activeDraft.id === null}
            exportingFormat={exportingFormat}
            onExport={handleExport}
            isTranslating={translateEbook.isPending}
            onTranslate={handleTranslate}
            shareSlug={activeDraft.shareSlug}
            isPublishing={publishShare.isPending}
            onPublishShare={handlePublishShare}
            origin={window.location.origin}
            onBack={() => {
              goToStep("manuscript");
            }}
          />
        );
      default:
        return renderLanding();
    }
  }

  function renderBody(): ReactElement {
    if (id !== undefined && draft === null) {
      if (project.isError) {
        return (
          <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
            <p className="text-sm font-medium text-destructive">{errorMessage(project.error)}</p>
            <button
              type="button"
              onClick={() => {
                void navigate(`${V2_BASE}/tools/ebook-generator`);
              }}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Back to projects
            </button>
          </div>
        );
      }
      return <p className="text-sm text-muted-foreground">Loading your ebook…</p>;
    }

    if (draft === null) {
      return renderLanding();
    }

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 text-card-foreground">
          <StepIndicator current={draft.currentStep} onStepSelect={goToStep} />
          <span
            className="text-xs text-muted-foreground"
            aria-live="polite"
            data-testid="save-status"
          >
            {autoSave.status === "saving"
              ? "Saving…"
              : autoSave.status === "saved"
                ? "All changes saved"
                : autoSave.status === "error"
                  ? "Save failed — retrying"
                  : "Not saved yet"}
          </span>
        </div>
        {renderStep(draft)}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="eb-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <BookOpenIcon className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 id="eb-heading" className="text-2xl font-semibold tracking-tight">
              Ebook Generator
            </h1>
            {draft !== null && (
              <button
                type="button"
                onClick={() => {
                  autoSave.flush();
                  void navigate(`${V2_BASE}/tools/ebook-generator`);
                  setDraft(null);
                }}
                className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                My projects
              </button>
            )}
          </div>
          <p className="text-muted-foreground">
            Write a complete, on-brand ebook — cover to chapters — and publish it.
          </p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
