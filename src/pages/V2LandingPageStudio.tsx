import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { MoreVertical, Download, Copy, Trash, Eye } from "lucide-react";

import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { supabase } from "@/integrations/supabase/client";
import { landingPageTemplates } from "@/data/landing-page-templates";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { V2StepIndicator } from "@/components/v2/landingstudio/V2StepIndicator";
import {
  V2BusinessInfoForm,
  type BusinessInfoData,
} from "@/components/v2/landingstudio/V2BusinessInfoForm";
import { V2TemplateGallery } from "@/components/v2/landingstudio/V2TemplateGallery";
import {
  V2BrandCustomization,
  type BrandSettings,
} from "@/components/v2/landingstudio/V2BrandCustomization";
import { V2AIGenerateButton } from "@/components/v2/landingstudio/V2AIGenerateButton";
import { V2PreviewPanel } from "@/components/v2/landingstudio/V2PreviewPanel";
import { V2EditSectionsPanel } from "@/components/v2/landingstudio/V2EditSectionsPanel";
import { V2ExportPanel } from "@/components/v2/landingstudio/V2ExportPanel";
import { V2PublishPanel } from "@/components/v2/landingstudio/V2PublishPanel";
import { V2LeadsSubmissionsTable } from "@/components/v2/landingstudio/V2LeadsSubmissionsTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

/**
 * v2 port of src/pages/LandingPageStudio.tsx
 * (Tools > "Landing Page Studio"; v1 route "/landing-page-studio",
 * v2 route "/v2/landing-page-studio").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - admin-only access (mirrors v1; also enforced by V2Layout admin gate).
 *  - ?project= URL param loads a landing_page_projects row (own user), maps
 *    fields, sets step 3 (preview) if generated_copy exists else step 2.
 *  - 3-step wizard (Business Info -> Design & Copy -> Preview/Export) with the
 *    same step gating + "Start New Project" reset.
 *  - Auto-save draft (3s debounce, insert/update landing_page_projects) with
 *    identical payload.
 *  - Copy generation via `generate-landing-page-copy`; publish via
 *    `publish-landing-page`; export via DOMPurify-sanitized HTML; form
 *    submissions via `form_submissions` + `send-lead-magnet`.
 *  - Projects list + Form Submissions tabs with identical query keys
 *    (`['landing-page-projects', userId]`, `['form-submissions', userId]`).
 *
 * Restyle only: wrapped in V2Layout; v1 gradient heading tokenized to plain
 * foreground; sonner/useToast -> v2Toast; portal Selects/Tooltips/Dialogs
 * re-themed via useV2Shell portalClass. Delete keeps v1 behavior exactly:
 * immediate delete from the DropdownMenu item (no confirmation). v1 files
 * untouched.
 */

export default function V2LandingPageStudio() {
  return (
    <V2Layout>
      <V2LandingPageStudioContent />
    </V2Layout>
  );
}

function V2LandingPageStudioContent() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isDark } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState("wizard");
  const [isLoadingProject, setIsLoadingProject] = useState(false);

  const [businessInfo, setBusinessInfo] = useState<BusinessInfoData>({
    businessName: "",
    industry: "",
    landingPageGoal: "",
    targetAudience: "",
    mainOffer: "",
    websiteUrl: "",
    logoUrl: "",
  });

  const [selectedTemplate, setSelectedTemplate] = useState("apex");
  const [useAutoColors, setUseAutoColors] = useState<boolean>(true);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({
    primaryColor: "#1a1a1a",
    secondaryColor: "#f59e0b",
    fontStyle: "Modern Sans",
    layoutDensity: "Balanced",
    ctaButtonStyle: "rounded",
  });

  const [generatedCopy, setGeneratedCopy] = useState<any>(null);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

  const resetToNewProject = () => {
    setCurrentProjectId(null);
    setBusinessInfo({
      businessName: "",
      industry: "",
      landingPageGoal: "",
      targetAudience: "",
      mainOffer: "",
      websiteUrl: "",
      logoUrl: "",
    });
    setSelectedTemplate("apex");
    setBrandSettings({
      primaryColor: "#1a1a1a",
      secondaryColor: "#f59e0b",
      fontStyle: "Modern Sans",
      layoutDensity: "Balanced",
      ctaButtonStyle: "rounded",
    });
    setGeneratedCopy(null);
    setCompletedSteps([]);
    setCurrentStep(1);
    v2Toast.success({ title: "Ready to create a new landing page!" });
  };

  const { data: profile } = useUserProfile();

  useEffect(() => {
    if (profile && !profile.is_admin) {
      v2Toast.error({
        title: "Access denied. This feature is for admins only.",
      });
      navigate("/v2/home");
    }
  }, [profile, navigate]);

  const { data: projects, refetch: refetchProjects } = useQuery({
    queryKey: ["landing-page-projects", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("landing_page_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  const currentProject = projects?.find((p) => p.id === currentProjectId);

  // Auto-save draft
  useEffect(() => {
    if (!user || currentStep === 1 || !businessInfo.businessName) return;

    const autoSave = setTimeout(async () => {
      try {
        const projectData = {
          user_id: user.id,
          business_name: businessInfo.businessName,
          industry: businessInfo.industry,
          landing_page_goal: businessInfo.landingPageGoal,
          target_audience: businessInfo.targetAudience,
          main_offer: businessInfo.mainOffer,
          website_url: businessInfo.websiteUrl,
          logo_url: businessInfo.logoUrl,
          template_id: selectedTemplate,
          brand_colors: {
            primary: brandSettings.primaryColor,
            secondary: brandSettings.secondaryColor,
          },
          font_style: brandSettings.fontStyle,
          layout_density: brandSettings.layoutDensity,
          cta_button_style: brandSettings.ctaButtonStyle,
          generated_copy: generatedCopy,
          status: "draft",
        };

        if (currentProjectId) {
          await supabase
            .from("landing_page_projects")
            .update(projectData)
            .eq("id", currentProjectId);
        } else {
          const { data, error } = await supabase
            .from("landing_page_projects")
            .insert(projectData)
            .select()
            .single();
          if (error) throw error;
          if (data) setCurrentProjectId(data.id);
        }
      } catch (error) {
        console.error("Auto-save error:", error);
      }
    }, 3000);

    return () => clearTimeout(autoSave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    businessInfo,
    selectedTemplate,
    brandSettings,
    generatedCopy,
    currentProjectId,
    currentStep,
  ]);

  // Load project from URL parameter
  useEffect(() => {
    const loadProjectFromUrl = async () => {
      const projectId = searchParams.get("project");
      if (!projectId || !user) return;

      setIsLoadingProject(true);
      try {
        const { data: project, error } = await supabase
          .from("landing_page_projects")
          .select("*")
          .eq("id", projectId)
          .eq("user_id", user.id)
          .single();

        if (error) throw error;

        setCurrentProjectId(project.id);
        setBusinessInfo({
          businessName: project.business_name || "",
          industry: project.industry || "",
          landingPageGoal: project.landing_page_goal || "",
          targetAudience: project.target_audience || "",
          mainOffer: project.main_offer || "",
          websiteUrl: project.website_url || "",
          logoUrl: project.logo_url || "",
        });

        setSelectedTemplate(project.template_id || "apex");

        if (
          project.brand_colors &&
          typeof project.brand_colors === "object" &&
          "primary" in project.brand_colors
        ) {
          const brandColors = project.brand_colors as {
            primary?: string;
            secondary?: string;
          };
          setBrandSettings({
            primaryColor: brandColors.primary || "#1a1a1a",
            secondaryColor: brandColors.secondary || "#f59e0b",
            fontStyle: project.font_style || "Modern Sans",
            layoutDensity: project.layout_density || "Balanced",
            ctaButtonStyle: project.cta_button_style || "rounded",
          });
        }

        if (project.generated_copy) {
          setGeneratedCopy(project.generated_copy);
          setCompletedSteps([1, 2]);
          setCurrentStep(3);
        } else {
          setCompletedSteps([1]);
          setCurrentStep(2);
        }

        setActiveTab("wizard");
        v2Toast.success({ title: "Project loaded successfully!" });
      } catch (error) {
        console.error("Failed to load project:", error);
        v2Toast.error({ title: "Failed to load project" });
      } finally {
        setIsLoadingProject(false);
      }
    };

    loadProjectFromUrl();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, user]);

  const handleNext = () => {
    setCompletedSteps([...completedSteps, currentStep]);
    setCurrentStep(currentStep + 1);
  };

  const handleBack = () => {
    setCurrentStep(currentStep - 1);
  };

  const handleTemplateSelect = (templateId: string) => {
    setSelectedTemplate(templateId);

    if (useAutoColors) {
      const template = landingPageTemplates.find((t) => t.id === templateId);
      if (template) {
        setBrandSettings((prev) => ({
          ...prev,
          primaryColor: template.defaultColors.primary,
          secondaryColor: template.defaultColors.secondary,
        }));
      }
    }
  };

  const handleGeneratedCopy = (copy: any) => {
    setGeneratedCopy(copy);
    if (!completedSteps.includes(2)) {
      setCompletedSteps([...completedSteps, 2]);
    }
  };

  const handleRegenerateSection = async (section: string) => {
    v2Toast({ title: `Regenerating ${section} section...` });
  };

  const deleteProject = async (id: string) => {
    try {
      const { error } = await supabase
        .from("landing_page_projects")
        .delete()
        .eq("id", id);
      if (error) throw error;
      v2Toast.success({ title: "Project deleted" });
      refetchProjects();
    } catch (error) {
      v2Toast.error({ title: "Failed to delete project" });
    }
  };

  if (!profile) {
    return <V2LoadingState fullPage />;
  }

  if (!profile.is_admin) {
    return null;
  }

  if (isLoadingProject) {
    return (
      <V2LoadingState fullPage message="Loading your landing page project..." />
    );
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <V2PageHeader
          title="Landing Page Studio"
          description="AI-Powered Landing Page & Funnel Generator"
        />

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="wizard">Create New</TabsTrigger>
            <TabsTrigger value="projects">My Landing Pages</TabsTrigger>
          </TabsList>

          <TabsContent value="wizard" className="space-y-8">
            <div className="mb-4 flex items-center justify-between">
              <V2StepIndicator
                currentStep={currentStep}
                onStepClick={setCurrentStep}
                completedSteps={completedSteps}
              />
              {(currentProjectId || generatedCopy) && (
                <Button
                  variant="outline"
                  onClick={resetToNewProject}
                  size="sm"
                >
                  Start New Project
                </Button>
              )}
            </div>

            {/* Step 1: Business Info */}
            {currentStep === 1 && (
              <V2BusinessInfoForm
                data={businessInfo}
                onChange={setBusinessInfo}
                onNext={handleNext}
                portalClass={portalClass}
              />
            )}

            {/* Step 2: Design & Copy */}
            {currentStep === 2 && (
              <div className="space-y-8">
                <Card className="p-6">
                  <h2 className="mb-6 text-2xl font-bold">
                    Choose Your Template
                  </h2>
                  <V2TemplateGallery
                    selectedTemplateId={selectedTemplate}
                    onSelectTemplate={handleTemplateSelect}
                    portalClass={portalClass}
                  />
                </Card>

                <V2BrandCustomization
                  settings={brandSettings}
                  onChange={setBrandSettings}
                  useAutoColors={useAutoColors}
                  onAutoColorsChange={setUseAutoColors}
                  templateName={
                    landingPageTemplates.find((t) => t.id === selectedTemplate)
                      ?.name
                  }
                  portalClass={portalClass}
                />

                <Card className="p-6">
                  <h2 className="mb-4 text-2xl font-bold">Generate AI Copy</h2>
                  <p className="mb-6 text-muted-foreground">
                    Our AI will create conversion-optimized copy for your entire
                    landing page
                  </p>
                  <V2AIGenerateButton
                    businessInfo={businessInfo}
                    onGenerated={handleGeneratedCopy}
                    portalClass={portalClass}
                  />
                </Card>

                <div className="flex gap-4">
                  <Button variant="outline" onClick={handleBack}>
                    Back
                  </Button>
                  <Button onClick={handleNext} disabled={!generatedCopy}>
                    Continue to Export
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Preview & Export */}
            {currentStep === 3 && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
                <div className="lg:col-span-3">
                  <V2PreviewPanel
                    generatedCopy={generatedCopy}
                    brandSettings={brandSettings}
                    templateId={selectedTemplate}
                    landingPageId={currentProjectId || undefined}
                  />
                </div>

                <div className="space-y-6 lg:col-span-2">
                  <V2EditSectionsPanel
                    generatedCopy={generatedCopy}
                    onChange={setGeneratedCopy}
                    onRegenerateSection={handleRegenerateSection}
                  />

                  <V2PublishPanel
                    projectId={currentProjectId || ""}
                    businessName={businessInfo.businessName}
                    isPublished={currentProject?.is_published}
                    publicUrl={currentProject?.public_url || undefined}
                    slug={currentProject?.slug || undefined}
                    pageViews={currentProject?.page_views}
                  />

                  <V2ExportPanel
                    generatedCopy={generatedCopy}
                    brandSettings={brandSettings}
                    templateId={selectedTemplate}
                    businessName={businessInfo.businessName}
                  />

                  <Button
                    variant="outline"
                    onClick={handleBack}
                    className="w-full"
                  >
                    Back to Design
                  </Button>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="projects">
            <Tabs defaultValue="pages" className="space-y-6">
              <TabsList>
                <TabsTrigger value="pages">Landing Pages</TabsTrigger>
                <TabsTrigger value="leads">Form Submissions</TabsTrigger>
              </TabsList>

              <TabsContent value="pages">
                <Card className="p-6">
                  <div className="mb-6">
                    <h2 className="mb-2 text-2xl font-bold">
                      My Landing Pages
                    </h2>
                    <div className="flex gap-4 text-sm">
                      <div>
                        Total:{" "}
                        <span className="font-semibold">
                          {projects?.length || 0}
                        </span>
                      </div>
                      <div>
                        Completed:{" "}
                        <span className="font-semibold">
                          {projects?.filter((p) => p.status === "completed")
                            .length || 0}
                        </span>
                      </div>
                      <div>
                        Drafts:{" "}
                        <span className="font-semibold">
                          {projects?.filter((p) => p.status === "draft")
                            .length || 0}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Business Name</TableHead>
                        <TableHead>Template</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {projects?.map((project) => (
                        <TableRow key={project.id}>
                          <TableCell className="font-medium">
                            {project.business_name}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {landingPageTemplates.find(
                                (t) => t.id === project.template_id,
                              )?.name || project.template_id}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {new Date(project.created_at).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                project.status === "completed"
                                  ? "default"
                                  : "secondary"
                              }
                            >
                              {project.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label="Project actions"
                                >
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                className={portalClass}
                              >
                                <DropdownMenuItem>
                                  <Eye className="mr-2 h-4 w-4" />
                                  Preview
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Download className="mr-2 h-4 w-4" />
                                  Download HTML
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Copy className="mr-2 h-4 w-4" />
                                  Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onClick={() => deleteProject(project.id)}
                                >
                                  <Trash className="mr-2 h-4 w-4" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {!projects ||
                    (projects.length === 0 && (
                      <div className="py-12 text-center text-muted-foreground">
                        No landing pages yet. Create your first one!
                      </div>
                    ))}
                </Card>
              </TabsContent>

              <TabsContent value="leads">
                <V2LeadsSubmissionsTable userId={user?.id} />
              </TabsContent>
            </Tabs>
          </TabsContent>
        </Tabs>
      </div>
    </main>
  );
}
