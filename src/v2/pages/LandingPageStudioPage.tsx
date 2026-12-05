/**
 * @file Landing Page Studio tool page: guided 3-step builder + saved pages/leads.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition page. It owns the full lifecycle: the create-new wizard
 * (business info → design & copy → export & publish), resume-by-URL via the
 * `?project=` search param (the id is written back on first create and
 * re-hydration is guarded), 3s debounced auto-save with flush-on-exit, the AI
 * generation / publish / logo-upload / lead-resend side effects, and the
 * "My Landing Pages" management views. Auth is enforced by the route's
 * RequireAuth wrapper.
 */
import { RocketLaunchIcon } from "@heroicons/react/24/outline";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { useSearchParams } from "react-router";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { AIGenerateButton } from "@/v2/features/landing-page-studio/AIGenerateButton";
import { BrandCustomization } from "@/v2/features/landing-page-studio/BrandCustomization";
import { BusinessInfoForm } from "@/v2/features/landing-page-studio/BusinessInfoForm";
import { EditSectionsPanel } from "@/v2/features/landing-page-studio/EditSectionsPanel";
import { ExportPanel } from "@/v2/features/landing-page-studio/ExportPanel";
import { LeadsSubmissionsTable } from "@/v2/features/landing-page-studio/LeadsSubmissionsTable";
import { PreviewPanel } from "@/v2/features/landing-page-studio/PreviewPanel";
import { ProjectsTable } from "@/v2/features/landing-page-studio/ProjectsTable";
import { PublishPanel } from "@/v2/features/landing-page-studio/PublishPanel";
import { StepIndicator } from "@/v2/features/landing-page-studio/StepIndicator";
import { TemplateGallery } from "@/v2/features/landing-page-studio/TemplateGallery";
import type {
  BrandSettings,
  BusinessInfo,
  FormSubmission,
  GeneratedCopy,
  LandingPageProject,
  LandingPageProjectInput,
} from "@/v2/features/landing-page-studio/api";
import {
  DEFAULT_BRAND_SETTINGS,
  DEFAULT_BUSINESS_INFO,
  DEFAULT_TEMPLATE_ID,
} from "@/v2/features/landing-page-studio/constants";
import { LANDING_PAGE_TEMPLATES, findTemplate, type LandingPageTemplate } from "@/v2/features/landing-page-studio/templates";
import {
  useDeleteProject,
  useGenerateCopy,
  useProject,
  useProjects,
  usePublishProject,
  useResendLeadMagnet,
  useSaveDraft,
  useSubmissions,
  useUnpublishProject,
  useUploadLogo,
} from "@/v2/features/landing-page-studio/useLandingPageStudio";

type TopTab = "create" | "manage";
type ManageTab = "pages" | "leads";

const AUTOSAVE_DELAY_MS = 3000;

/** Extracts a user-facing message from an unknown error. */
function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong.";
}

/** Merges a single regenerated section into the existing copy (type-safe). */
function mergeSection(prev: GeneratedCopy, section: string, next: GeneratedCopy): GeneratedCopy {
  switch (section) {
    case "hero":
      return { ...prev, hero: next.hero ?? prev.hero };
    case "benefits":
      return { ...prev, benefits: next.benefits ?? prev.benefits };
    case "socialProof":
      return { ...prev, socialProof: next.socialProof ?? prev.socialProof };
    case "features":
      return { ...prev, features: next.features ?? prev.features };
    case "faq":
      return { ...prev, faq: next.faq ?? prev.faq };
    case "finalCta":
      return { ...prev, finalCta: next.finalCta ?? prev.finalCta };
    default:
      return next;
  }
}

/** Renders the Landing Page Studio (wizard + saved pages + leads). */
export function LandingPageStudioPage(): ReactElement {
  const [searchParams, setSearchParams] = useSearchParams();
  const projectParam = searchParams.get("project");

  const projects = useProjects();
  const submissions = useSubmissions();
  const project = useProject(projectParam);
  const saveDraft = useSaveDraft();
  const deleteProject = useDeleteProject();
  const uploadLogo = useUploadLogo();
  const generateCopy = useGenerateCopy();
  const publishProject = usePublishProject();
  const unpublishProject = useUnpublishProject();
  const resendLeadMagnet = useResendLeadMagnet();

  const [activeTab, setActiveTab] = useState<TopTab>("create");
  const [manageTab, setManageTab] = useState<ManageTab>("pages");
  const [step, setStep] = useState(1);
  const [businessInfo, setBusinessInfo] = useState<BusinessInfo>(DEFAULT_BUSINESS_INFO);
  const [templateId, setTemplateId] = useState<string>(DEFAULT_TEMPLATE_ID);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>(DEFAULT_BRAND_SETTINGS);
  const [useTemplateColors, setUseTemplateColors] = useState(true);
  const [generatedCopy, setGeneratedCopy] = useState<GeneratedCopy | undefined>(undefined);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [resendingId, setResendingId] = useState<string | null>(null);

  const currentProjectIdRef = useRef<string | null>(null);
  const hydratedIdRef = useRef<string | null>(null);
  const skipAutoSaveRef = useRef(false);

  useEffect(() => {
    currentProjectIdRef.current = currentProjectId;
  }, [currentProjectId]);

  const projectList = useMemo(() => projects.data ?? [], [projects.data]);
  const submissionList = useMemo(() => submissions.data ?? [], [submissions.data]);

  const currentProjectRecord = useMemo<LandingPageProject | null>(
    () => projectList.find((entry) => entry.id === currentProjectId) ?? null,
    [projectList, currentProjectId],
  );

  const businessInfoComplete =
    businessInfo.businessName.trim() !== "" &&
    businessInfo.industry.trim() !== "" &&
    businessInfo.landingPageGoal.trim() !== "" &&
    businessInfo.targetAudience.trim() !== "" &&
    businessInfo.mainOffer.trim() !== "";

  const canSave = businessInfo.businessName.trim() !== "";

  const completedSteps = useMemo<readonly number[]>(() => {
    const done: number[] = [];
    if (businessInfoComplete) done.push(1);
    if (generatedCopy !== undefined) done.push(2);
    return done;
  }, [businessInfoComplete, generatedCopy]);

  const input = useMemo<LandingPageProjectInput>(
    () => ({
      businessName: businessInfo.businessName,
      industry: businessInfo.industry,
      landingPageGoal: businessInfo.landingPageGoal,
      targetAudience: businessInfo.targetAudience,
      mainOffer: businessInfo.mainOffer,
      websiteUrl: businessInfo.websiteUrl,
      logoUrl: businessInfo.logoUrl,
      templateId,
      brandColors: { primary: brandSettings.primaryColor, secondary: brandSettings.secondaryColor },
      fontStyle: brandSettings.fontStyle,
      layoutDensity: brandSettings.layoutDensity,
      ctaButtonStyle: brandSettings.ctaButtonStyle,
      generatedCopy,
      status: generatedCopy !== undefined ? "completed" : "draft",
    }),
    [businessInfo, templateId, brandSettings, generatedCopy],
  );

  const inputSignature = useMemo(() => JSON.stringify(input), [input]);

  const adoptCreatedId = useCallback(
    (saved: LandingPageProject): void => {
      if (currentProjectIdRef.current === null) {
        hydratedIdRef.current = saved.id;
        currentProjectIdRef.current = saved.id;
        setCurrentProjectId(saved.id);
        setSearchParams({ project: saved.id }, { replace: true });
      }
    },
    [setSearchParams],
  );

  const hydrateFrom = useCallback((entry: LandingPageProject): void => {
    skipAutoSaveRef.current = true;
    hydratedIdRef.current = entry.id;
    currentProjectIdRef.current = entry.id;
    setBusinessInfo({
      businessName: entry.businessName,
      industry: entry.industry,
      landingPageGoal: entry.landingPageGoal,
      targetAudience: entry.targetAudience,
      mainOffer: entry.mainOffer,
      websiteUrl: entry.websiteUrl ?? "",
      logoUrl: entry.logoUrl ?? "",
    });
    setTemplateId(entry.templateId);
    setBrandSettings({
      primaryColor: entry.brandColors.primary,
      secondaryColor: entry.brandColors.secondary,
      fontStyle: entry.fontStyle,
      layoutDensity: entry.layoutDensity,
      ctaButtonStyle: entry.ctaButtonStyle,
    });
    setUseTemplateColors(false);
    setGeneratedCopy(entry.generatedCopy);
    setCurrentProjectId(entry.id);
    setStep(2);
    setActiveTab("create");
  }, []);

  // Resume-by-URL: adopt a project loaded via ?project= into local state once.
  useEffect(() => {
    if (project.data !== undefined && hydratedIdRef.current !== project.data.id) {
      hydrateFrom(project.data);
    }
  }, [project.data, hydrateFrom]);

  // Debounced auto-save while editing in the wizard.
  useEffect(() => {
    if (activeTab !== "create" || !canSave) return;
    if (skipAutoSaveRef.current) {
      skipAutoSaveRef.current = false;
      return;
    }
    const handle = window.setTimeout(() => {
      saveDraft.mutate({ id: currentProjectIdRef.current, input }, { onSuccess: adoptCreatedId });
    }, AUTOSAVE_DELAY_MS);
    return () => {
      window.clearTimeout(handle);
    };
    // inputSignature captures the content of `input`; other deps gate/flush.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputSignature, activeTab, canSave]);

  function resetDraft(): void {
    skipAutoSaveRef.current = true;
    hydratedIdRef.current = null;
    currentProjectIdRef.current = null;
    setCurrentProjectId(null);
    setBusinessInfo(DEFAULT_BUSINESS_INFO);
    setTemplateId(DEFAULT_TEMPLATE_ID);
    setBrandSettings(DEFAULT_BRAND_SETTINGS);
    setUseTemplateColors(true);
    setGeneratedCopy(undefined);
    setStep(1);
    if (searchParams.get("project") !== null) {
      setSearchParams({}, { replace: true });
    }
  }

  function handleStartNew(): void {
    resetDraft();
    setActiveTab("create");
  }

  function switchTab(next: TopTab): void {
    if (next === "manage" && activeTab === "create" && canSave) {
      // Flush a pending draft so nothing is lost when leaving the wizard.
      saveDraft.mutate({ id: currentProjectIdRef.current, input }, { onSuccess: adoptCreatedId });
    }
    setActiveTab(next);
  }

  function handleSelectTemplate(template: LandingPageTemplate): void {
    setTemplateId(template.id);
    if (useTemplateColors) {
      setBrandSettings((prev) => ({
        ...prev,
        primaryColor: template.defaultColors.primary,
        secondaryColor: template.defaultColors.secondary,
      }));
    }
  }

  function handleToggleTemplateColors(next: boolean): void {
    setUseTemplateColors(next);
    if (next) {
      const template = findTemplate(templateId);
      if (template !== undefined) {
        setBrandSettings((prev) => ({
          ...prev,
          primaryColor: template.defaultColors.primary,
          secondaryColor: template.defaultColors.secondary,
        }));
      }
    }
  }

  function handleUploadLogo(file: File): void {
    uploadLogo.mutate(file, {
      onSuccess: (url) => {
        setBusinessInfo((prev) => ({ ...prev, logoUrl: url }));
        notify.success("Logo uploaded");
      },
      onError: (error) => {
        notify.danger("Couldn't upload logo", { description: messageOf(error) });
      },
    });
  }

  function handleGenerate(section?: string): void {
    if (businessInfo.businessName.trim() === "") {
      notify.warning("Add your business name first");
      return;
    }
    setRegeneratingSection(section ?? null);
    generateCopy.mutate(
      { businessInfo, regenerateSection: section },
      {
        onSuccess: (copy) => {
          if (section !== undefined) {
            setGeneratedCopy((prev) => (prev === undefined ? copy : mergeSection(prev, section, copy)));
            notify.success("Section regenerated");
          } else {
            setGeneratedCopy(copy);
            notify.success("Copy generated!", { description: "Review and tweak it below." });
          }
        },
        onError: (error) => {
          notify.danger("Couldn't generate copy", { description: messageOf(error) });
        },
        onSettled: () => {
          setRegeneratingSection(null);
        },
      },
    );
  }

  function handlePublish(): void {
    const publish = (projectId: string): void => {
      publishProject.mutate(projectId, {
        onSuccess: (result) => {
          notify.success("Landing page published!", { description: result.publicUrl });
        },
        onError: (error) => {
          notify.danger("Couldn't publish", { description: messageOf(error) });
        },
      });
    };
    const existingId = currentProjectIdRef.current;
    if (existingId !== null) {
      publish(existingId);
      return;
    }
    // No saved project yet — persist first, then publish the new row.
    saveDraft.mutate(
      { id: null, input },
      {
        onSuccess: (saved) => {
          adoptCreatedId(saved);
          publish(saved.id);
        },
        onError: (error) => {
          notify.danger("Couldn't save before publishing", { description: messageOf(error) });
        },
      },
    );
  }

  function handleUnpublish(): void {
    const existingId = currentProjectIdRef.current;
    if (existingId === null) return;
    unpublishProject.mutate(existingId, {
      onSuccess: () => {
        notify.info("Reverted to draft");
      },
      onError: (error) => {
        notify.danger("Couldn't unpublish", { description: messageOf(error) });
      },
    });
  }

  function handleCopyUrl(url: string): void {
    void navigator.clipboard.writeText(url).then(
      () => {
        notify.success("Link copied to clipboard");
      },
      () => {
        notify.danger("Couldn't copy link");
      },
    );
  }

  function handleOpenProject(entry: LandingPageProject): void {
    hydrateFrom(entry);
    setSearchParams({ project: entry.id });
  }

  function handleDeleteProject(entry: LandingPageProject): void {
    setDeletingId(entry.id);
    deleteProject.mutate(entry.id, {
      onSuccess: () => {
        notify.success("Landing page deleted");
        if (currentProjectIdRef.current === entry.id) {
          resetDraft();
        }
      },
      onError: (error) => {
        notify.danger("Couldn't delete", { description: messageOf(error) });
      },
      onSettled: () => {
        setDeletingId(null);
      },
    });
  }

  function handleResend(submission: FormSubmission): void {
    setResendingId(submission.id);
    resendLeadMagnet.mutate(
      { submissionId: submission.id, email: submission.email, firstName: submission.firstName },
      {
        onSuccess: () => {
          notify.success("Lead magnet resent", { description: submission.email });
        },
        onError: (error) => {
          notify.danger("Couldn't resend", { description: messageOf(error) });
        },
        onSettled: () => {
          setResendingId(null);
        },
      },
    );
  }

  const isGeneratingAll = generateCopy.isPending && regeneratingSection === null;
  const saveStatus = saveDraft.isPending
    ? "Saving…"
    : saveDraft.isError
      ? "Save failed — will retry"
      : currentProjectId !== null
        ? "All changes saved"
        : "Not saved yet";

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="lps-heading">
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <RocketLaunchIcon className="h-6 w-6" />
        </span>
        <div>
          <h1 id="lps-heading" className="text-2xl font-semibold tracking-tight">
            Landing Page Studio
          </h1>
          <p className="text-muted-foreground">
            Design, generate, and publish high-converting landing pages with AI.
          </p>
        </div>
      </header>

      <div className="flex gap-1 border-b" role="tablist" aria-label="Landing Page Studio sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "create"}
          onClick={() => {
            switchTab("create");
          }}
          className={
            activeTab === "create"
              ? "-mb-px border-b-2 border-primary px-4 py-2 text-sm font-semibold text-primary"
              : "-mb-px border-b-2 border-transparent px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          }
        >
          Create New
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "manage"}
          onClick={() => {
            switchTab("manage");
          }}
          className={
            activeTab === "manage"
              ? "-mb-px border-b-2 border-primary px-4 py-2 text-sm font-semibold text-primary"
              : "-mb-px border-b-2 border-transparent px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          }
        >
          My Landing Pages
        </button>
      </div>

      {activeTab === "create" ? renderWizard() : renderManage()}
    </section>
  );

  function renderWizard(): ReactElement {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card px-4 py-2 text-card-foreground">
          <StepIndicator
            currentStep={step}
            completedSteps={completedSteps}
            onStepClick={(next) => {
              setStep(next);
            }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground" aria-live="polite" data-testid="lps-save-status">
            {saveStatus}
          </span>
          {currentProjectId !== null && (
            <button
              type="button"
              onClick={handleStartNew}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Start new
            </button>
          )}
        </div>

        {step === 1 && (
          <BusinessInfoForm
            value={businessInfo}
            onChange={setBusinessInfo}
            onUploadLogo={handleUploadLogo}
            isUploadingLogo={uploadLogo.isPending}
            onNext={() => {
              setStep(2);
            }}
          />
        )}

        {step === 2 && (
          <div className="flex flex-col gap-6">
            <TemplateGallery
              templates={LANDING_PAGE_TEMPLATES}
              selectedId={templateId}
              onSelect={handleSelectTemplate}
            />
            <BrandCustomization
              value={brandSettings}
              onChange={setBrandSettings}
              useTemplateColors={useTemplateColors}
              onToggleTemplateColors={handleToggleTemplateColors}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4 text-card-foreground">
              <div>
                <h3 className="text-sm font-semibold">AI copywriting</h3>
                <p className="text-xs text-muted-foreground">
                  Generate a full page of conversion copy from your business details.
                </p>
              </div>
              <AIGenerateButton
                isGenerating={isGeneratingAll}
                disabled={!businessInfoComplete}
                onGenerate={() => {
                  handleGenerate();
                }}
              />
            </div>

            {generatedCopy !== undefined && (
              <div className="grid gap-6 lg:grid-cols-2">
                <EditSectionsPanel
                  copy={generatedCopy}
                  onChange={setGeneratedCopy}
                  onRegenerateSection={(section) => {
                    handleGenerate(section);
                  }}
                  regeneratingSection={generateCopy.isPending ? regeneratingSection : null}
                />
                <PreviewPanel
                  copy={generatedCopy}
                  brandSettings={brandSettings}
                  businessName={businessInfo.businessName}
                />
              </div>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                }}
                className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(3);
                }}
                disabled={generatedCopy === undefined}
                className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to Export
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-6">
            <PublishPanel
              isPublished={currentProjectRecord?.isPublished ?? false}
              isPublishing={publishProject.isPending || unpublishProject.isPending}
              canPublish={generatedCopy !== undefined}
              publicUrl={currentProjectRecord?.publicUrl ?? null}
              pageViews={currentProjectRecord?.pageViews ?? 0}
              onPublish={handlePublish}
              onUnpublish={handleUnpublish}
              onCopyUrl={() => {
                if (currentProjectRecord?.publicUrl != null) {
                  handleCopyUrl(currentProjectRecord.publicUrl);
                }
              }}
            />
            {generatedCopy !== undefined ? (
              <ExportPanel
                generatedCopy={generatedCopy}
                brandSettings={brandSettings}
                businessName={businessInfo.businessName}
              />
            ) : (
              <p className="rounded-lg border bg-card p-6 text-sm text-muted-foreground">
                Generate your copy in the previous step to enable export.
              </p>
            )}
            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                }}
                className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Back
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  function renderManage(): ReactElement {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex gap-1" role="tablist" aria-label="Saved data">
          <button
            type="button"
            role="tab"
            aria-selected={manageTab === "pages"}
            onClick={() => {
              setManageTab("pages");
            }}
            className={
              manageTab === "pages"
                ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                : "rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            }
          >
            Landing Pages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={manageTab === "leads"}
            onClick={() => {
              setManageTab("leads");
            }}
            className={
              manageTab === "leads"
                ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground"
                : "rounded-md border border-input bg-background px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-muted"
            }
          >
            Form Submissions
          </button>
        </div>

        {manageTab === "pages" ? renderProjects() : renderLeads()}
      </div>
    );
  }

  function renderProjects(): ReactElement {
    if (projects.isPending) {
      return (
        <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading your landing pages…
        </div>
      );
    }
    if (projects.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(projects.error)}</p>
          <button
            type="button"
            onClick={() => {
              void projects.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <ProjectsTable
        projects={projectList}
        onOpen={handleOpenProject}
        onDelete={handleDeleteProject}
        deletingId={deletingId}
      />
    );
  }

  function renderLeads(): ReactElement {
    if (submissions.isPending) {
      return (
        <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
          Loading your leads…
        </div>
      );
    }
    if (submissions.isError) {
      return (
        <div className="flex flex-col items-start gap-3 rounded-lg border bg-card p-6 text-card-foreground">
          <p className="text-sm font-medium text-destructive">{messageOf(submissions.error)}</p>
          <button
            type="button"
            onClick={() => {
              void submissions.refetch();
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Retry
          </button>
        </div>
      );
    }
    return (
      <LeadsSubmissionsTable
        submissions={submissionList}
        onResend={handleResend}
        resendingId={resendingId}
      />
    );
  }
}
