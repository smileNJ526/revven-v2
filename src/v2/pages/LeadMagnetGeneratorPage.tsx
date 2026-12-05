/**
 * @file Lead Magnet Generator tool page: guided multi-step builder + saved list.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It backs TWO routes with ONE component:
 * "tools/lead-magnet-generator" (landing: start new + saved projects) and
 * "tools/lead-magnet-generator/:id" (resume a saved project by route param). It
 * owns the whole flow — template pick, business info, streamed concept & title
 * ideation, parallel content + cover generation, preview/PDF export, save/load,
 * and the optional funnel generation. On first save it writes the new id into
 * the URL so the draft is reopenable. Auth is enforced by RequireAuth.
 */
import { DocumentArrowDownIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useState, type ReactElement } from "react";
import { useNavigate, useParams } from "react-router";
import { V2_BASE } from "@/v2/api/basePath";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { BusinessInfoForm, type BusinessInfoPatch } from "@/v2/features/lead-magnet-generator/BusinessInfoForm";
import { ConceptStep } from "@/v2/features/lead-magnet-generator/ConceptStep";
import { GenerationProgress } from "@/v2/features/lead-magnet-generator/GenerationProgress";
import { RecentProjectsList } from "@/v2/features/lead-magnet-generator/RecentProjectsList";
import { ReviewExportStep, type BrandingPatch } from "@/v2/features/lead-magnet-generator/ReviewExportStep";
import { StepIndicator } from "@/v2/features/lead-magnet-generator/StepIndicator";
import { TemplateGallery } from "@/v2/features/lead-magnet-generator/TemplateGallery";
import { TitleStep } from "@/v2/features/lead-magnet-generator/TitleStep";
import type {
  BrandingInfo,
  BusinessInfo,
  LeadMagnetProjectInput,
  StructuredLeadMagnetContent,
} from "@/v2/features/lead-magnet-generator/api";
import {
  DEFAULT_LANGUAGE,
  extractTitleFromRecommendation,
  type LeadMagnetStep,
} from "@/v2/features/lead-magnet-generator/constants";
import { exportLeadMagnetPdf } from "@/v2/features/lead-magnet-generator/exportPdf";
import type { IndustryTemplate } from "@/v2/features/lead-magnet-generator/industryTemplates";
import {
  useConceptStream,
  useDeleteProject,
  useGenerateFunnel,
  useGenerateLeadMagnet,
  useLeadMagnetProject,
  useRecentProjects,
  useSaveProject,
  useTitleStream,
} from "@/v2/features/lead-magnet-generator/useLeadMagnetGenerator";

const DEFAULT_BUSINESS_INFO: BusinessInfo = {
  industry: "",
  idealCustomer: "",
  mainProblem: "",
  customerJourney: "",
  preferredType: "",
  targetLanguage: DEFAULT_LANGUAGE,
};

const DEFAULT_BRANDING: BrandingInfo = {
  businessName: "",
  additionalBranding: "",
};

/** The first (pre-indicator) screen of the wizard, plus the tracked steps. */
type Phase = "template" | LeadMagnetStep;

function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Seeds the business-info form from a chosen industry template. */
function applyTemplateDefaults(template: IndustryTemplate, language: string): BusinessInfo {
  const recommended = template.contentStrategy.recommendedType;
  return {
    industry: template.name,
    idealCustomer: template.defaultContext.idealCustomerProfile,
    mainProblem: template.defaultContext.commonPainPoints.join(", "),
    customerJourney: template.defaultContext.typicalJourneyStages.join(" → "),
    preferredType: recommended === "both" ? "" : recommended,
    targetLanguage: language,
  };
}

/** Renders the Lead Magnet Generator (landing + guided wizard). */
export function LeadMagnetGeneratorPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [active, setActive] = useState(false);
  const [phase, setPhase] = useState<Phase>("template");
  const [template, setTemplate] = useState<IndustryTemplate | null>(null);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>(DEFAULT_BUSINESS_INFO);
  const [branding, setBranding] = useState<BrandingInfo>(DEFAULT_BRANDING);
  const [selectedRecommendation, setSelectedRecommendation] = useState("");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState<StructuredLeadMagnetContent | null>(null);
  const [coverImage, setCoverImage] = useState("");
  const [savedId, setSavedId] = useState<string | null>(null);
  const [landingPageId, setLandingPageId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const recent = useRecentProjects();
  const project = useLeadMagnetProject(id ?? null);
  const concept = useConceptStream();
  const titleStream = useTitleStream();
  const generate = useGenerateLeadMagnet();
  const saveProject = useSaveProject();
  const deleteProject = useDeleteProject();
  const funnel = useGenerateFunnel();

  // Adopt a project loaded via the :id route into local state (once).
  useEffect(() => {
    if (id === undefined || project.data === undefined) {
      return;
    }
    if (savedId === project.data.id) {
      return;
    }
    const loaded = project.data;
    setActive(true);
    setPhase("content");
    setTemplate(null);
    setBusinessInfo(loaded.businessInfo);
    setBranding(loaded.brandingInfo);
    setTitle(loaded.title);
    setContent(loaded.structuredContent);
    setCoverImage(loaded.coverImageUrl ?? "");
    setSavedId(loaded.id);
    setLandingPageId(loaded.landingPageId);
    setSelectedRecommendation("");
  }, [id, project.data, savedId]);

  // Reset to the landing view when navigating back to the base route.
  useEffect(() => {
    if (id === undefined && savedId !== null) {
      setActive(false);
      setSavedId(null);
    }
  }, [id, savedId]);

  const buildInput = useCallback(
    (structuredContent: StructuredLeadMagnetContent): LeadMagnetProjectInput => ({
      templateId: template?.id ?? null,
      businessInfo,
      brandingInfo: branding,
      title: title.trim() === "" ? structuredContent.title : title,
      structuredContent,
      coverImageUrl: coverImage === "" ? null : coverImage,
      pdfUrl: null,
      status: "completed",
    }),
    [template, businessInfo, branding, title, coverImage],
  );

  const persist = useCallback(
    async (structuredContent: StructuredLeadMagnetContent): Promise<string> => {
      const saved = await saveProject.mutateAsync({ id: savedId, input: buildInput(structuredContent) });
      if (savedId === null) {
        setSavedId(saved.id);
        // Write the new id into the URL so the draft is reopenable (resume-by-URL).
        void navigate(`${V2_BASE}/tools/lead-magnet-generator/${saved.id}`, { replace: true });
      }
      return saved.id;
    },
    [saveProject, savedId, buildInput, navigate],
  );

  function resetWizard(): void {
    setTemplate(null);
    setBusinessInfo(DEFAULT_BUSINESS_INFO);
    setBranding(DEFAULT_BRANDING);
    setSelectedRecommendation("");
    setTitle("");
    setContent(null);
    setCoverImage("");
    setSavedId(null);
    setLandingPageId(null);
  }

  function handleStartNew(): void {
    resetWizard();
    setActive(true);
    setPhase("template");
  }

  function handleBackToList(): void {
    setActive(false);
    resetWizard();
    if (id !== undefined) {
      void navigate(`${V2_BASE}/tools/lead-magnet-generator`);
    }
  }

  function handleOpen(projectId: string): void {
    void navigate(`${V2_BASE}/tools/lead-magnet-generator/${projectId}`);
  }

  function handleDelete(projectId: string): void {
    setDeletingId(projectId);
    deleteProject.mutate(projectId, {
      onSuccess: () => {
        notify.success("Lead magnet deleted");
      },
      onError: (error) => {
        notify.danger("Couldn't delete", { description: errorMessage(error) });
      },
      onSettled: () => {
        setDeletingId(null);
      },
    });
  }

  function handleSelectTemplate(chosen: IndustryTemplate): void {
    setTemplate(chosen);
    setBusinessInfo(applyTemplateDefaults(chosen, businessInfo.targetLanguage));
    setPhase("business");
  }

  function handleStartFromScratch(): void {
    setTemplate(null);
    setBusinessInfo({ ...DEFAULT_BUSINESS_INFO, targetLanguage: businessInfo.targetLanguage });
    setPhase("business");
  }

  function handleBusinessNext(): void {
    concept.start(businessInfo, template);
    setPhase("concept");
  }

  function handleUseOriginalTitle(): void {
    setTitle(extractTitleFromRecommendation(selectedRecommendation));
    setPhase("title");
  }

  function handleGenerateTitles(): void {
    titleStream.start(selectedRecommendation);
    setPhase("title");
  }

  function handleGenerateContent(): void {
    generate.mutate(
      { title, businessInfo, templateId: template?.id ?? null },
      {
        onSuccess: (result) => {
          setContent(result.content);
          setCoverImage(result.coverImage);
          setPhase("content");
          void persist(result.content).catch((error: unknown) => {
            notify.danger("Couldn't save", { description: errorMessage(error) });
          });
        },
        onError: (error) => {
          notify.danger("Generation failed", { description: errorMessage(error) });
        },
      },
    );
    setPhase("content");
  }

  function handleSave(): void {
    if (content === null) {
      return;
    }
    void persist(content)
      .then(() => {
        notify.success("Lead magnet saved");
      })
      .catch((error: unknown) => {
        notify.danger("Couldn't save", { description: errorMessage(error) });
      });
  }

  function handleExportPdf(): void {
    if (content === null) {
      return;
    }
    exportLeadMagnetPdf({
      content,
      branding,
      coverImage,
      languageCode: businessInfo.targetLanguage,
    });
    if (savedId === null) {
      void persist(content).catch(() => undefined);
    }
    notify.success("PDF downloaded");
  }

  function handleGenerateFunnel(): void {
    if (content === null) {
      return;
    }
    const structured = content;
    void (async () => {
      try {
        const leadMagnetId = await persist(structured);
        const newLandingPageId = await funnel.mutateAsync({
          leadMagnetId,
          structuredContent: structured,
          businessInfo,
          brandingInfo: branding,
        });
        setLandingPageId(newLandingPageId);
        notify.success("Landing page created");
      } catch (error) {
        notify.danger("Couldn't create landing page", { description: errorMessage(error) });
      }
    })();
  }

  function handleStepSelect(step: LeadMagnetStep): void {
    setPhase(step);
  }

  function handleBusinessChange(patch: BusinessInfoPatch): void {
    setBusinessInfo((current) => ({ ...current, ...patch }));
  }

  function handleBrandingChange(patch: BrandingPatch): void {
    setBranding((current) => ({ ...current, ...patch }));
  }

  function renderLanding(): ReactElement {
    return (
      <div className="flex flex-col gap-8">
        <div className="flex flex-col items-start gap-4 rounded-lg border bg-card p-8 text-card-foreground">
          <div>
            <h2 className="text-lg font-semibold">Create a new lead magnet</h2>
            <p className="text-sm text-muted-foreground">
              Turn your expertise into a polished, downloadable lead magnet — content, cover, and a
              matching landing page.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartNew}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Create lead magnet
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Your saved lead magnets</h2>
          <RecentProjectsList
            projects={recent.data ?? []}
            isLoading={recent.isPending}
            errorMessage={recent.isError ? errorMessage(recent.error) : null}
            deletingId={deletingId}
            onOpen={handleOpen}
            onDelete={handleDelete}
          />
        </div>
      </div>
    );
  }

  function renderPhase(): ReactElement {
    switch (phase) {
      case "template":
        return (
          <TemplateGallery
            onSelectTemplate={handleSelectTemplate}
            onStartFromScratch={handleStartFromScratch}
          />
        );
      case "business":
        return (
          <BusinessInfoForm
            businessInfo={businessInfo}
            template={template}
            isGenerating={concept.isStreaming}
            onChange={handleBusinessChange}
            onNext={handleBusinessNext}
            onBack={() => {
              setPhase("template");
            }}
          />
        );
      case "concept":
        return (
          <ConceptStep
            result={concept.result}
            isStreaming={concept.isStreaming}
            errorMessage={concept.error !== null ? concept.error.message : null}
            selectedRecommendation={selectedRecommendation}
            onSelectRecommendation={setSelectedRecommendation}
            onEditRecommendation={setSelectedRecommendation}
            onRegenerate={() => {
              concept.start(businessInfo, template);
            }}
            onUseOriginalTitle={handleUseOriginalTitle}
            onGenerateTitles={handleGenerateTitles}
            onBack={() => {
              setPhase("business");
            }}
          />
        );
      case "title":
        return (
          <TitleStep
            titles={titleStream.titles}
            isStreaming={titleStream.isStreaming}
            errorMessage={titleStream.error !== null ? titleStream.error.message : null}
            title={title}
            isGeneratingContent={generate.isPending}
            onTitleChange={setTitle}
            onRegenerate={() => {
              titleStream.start(selectedRecommendation);
            }}
            onNext={handleGenerateContent}
            onBack={() => {
              setPhase("concept");
            }}
          />
        );
      case "content":
        if (generate.isPending || content === null) {
          return <GenerationProgress />;
        }
        return (
          <ReviewExportStep
            content={content}
            coverImage={coverImage}
            branding={branding}
            languageCode={businessInfo.targetLanguage}
            isSaving={saveProject.isPending}
            landingPageId={landingPageId}
            isGeneratingFunnel={funnel.isPending}
            funnelError={funnel.isError ? errorMessage(funnel.error) : null}
            onBrandingChange={handleBrandingChange}
            onSave={handleSave}
            onExportPdf={handleExportPdf}
            onGenerateFunnel={handleGenerateFunnel}
            onBack={() => {
              setPhase("title");
            }}
          />
        );
      default:
        return renderLanding();
    }
  }

  function renderBody(): ReactElement {
    if (id !== undefined && !active) {
      if (project.isError) {
        return (
          <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
            <p className="text-sm font-medium text-destructive">{errorMessage(project.error)}</p>
            <button
              type="button"
              onClick={handleBackToList}
              className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Back to lead magnets
            </button>
          </div>
        );
      }
      return <p className="text-sm text-muted-foreground">Loading your lead magnet…</p>;
    }

    if (!active) {
      return renderLanding();
    }

    return (
      <div className="flex flex-col gap-6">
        {phase !== "template" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 text-card-foreground">
            <StepIndicator current={phase} onStepSelect={handleStepSelect} />
          </div>
        )}
        {renderPhase()}
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="lm-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <DocumentArrowDownIcon className="h-6 w-6" />
        </span>
        <div className="flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 id="lm-heading" className="text-2xl font-semibold tracking-tight">
              Lead Magnet Generator
            </h1>
            {active && (
              <button
                type="button"
                onClick={handleBackToList}
                className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                My lead magnets
              </button>
            )}
          </div>
          <p className="text-muted-foreground">
            Create a high-converting lead magnet — from concept to cover to a matching funnel.
          </p>
        </div>
      </header>

      <div aria-live="polite">{renderBody()}</div>
    </section>
  );
}
