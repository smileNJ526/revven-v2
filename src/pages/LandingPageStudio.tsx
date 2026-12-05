import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useAuth } from "@/contexts/AuthContext";
import { StepIndicator } from "@/components/landing-page-studio/StepIndicator";
import { BusinessInfoForm, type BusinessInfoData } from "@/components/landing-page-studio/BusinessInfoForm";
import { TemplateGallery } from "@/components/landing-page-studio/TemplateGallery";
import { BrandCustomization, type BrandSettings } from "@/components/landing-page-studio/BrandCustomization";
import { AIGenerateButton } from "@/components/landing-page-studio/AIGenerateButton";
import { PreviewPanel } from "@/components/landing-page-studio/PreviewPanel";
import { EditSectionsPanel } from "@/components/landing-page-studio/EditSectionsPanel";
import { ExportPanel } from "@/components/landing-page-studio/ExportPanel";
import { PublishPanel } from "@/components/landing-page-studio/PublishPanel";
import { LeadsSubmissionsTable } from "@/components/landing-page-studio/LeadsSubmissionsTable";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { MoreVertical, Download, Copy, Trash, Eye } from "lucide-react";
import { landingPageTemplates } from "@/data/landing-page-templates";
import type { LandingPageTemplate } from "@/data/landing-page-templates";

export default function LandingPageStudio() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState("wizard");
  const [isLoadingProject, setIsLoadingProject] = useState(false);

  // Form state
  const [businessInfo, setBusinessInfo] = useState<BusinessInfoData>({
    businessName: "",
    industry: "",
    landingPageGoal: "",
    targetAudience: "",
    mainOffer: "",
    websiteUrl: "",
    logoUrl: ""
  });

  const [selectedTemplate, setSelectedTemplate] = useState("apex");
  const [useAutoColors, setUseAutoColors] = useState<boolean>(true);
  const [brandSettings, setBrandSettings] = useState<BrandSettings>({
    primaryColor: "#1a1a1a",
    secondaryColor: "#f59e0b",
    fontStyle: "Modern Sans",
    layoutDensity: "Balanced",
    ctaButtonStyle: "rounded"
  });

  const [generatedCopy, setGeneratedCopy] = useState<any>(null);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);

  // Reset function for starting a new project
  const resetToNewProject = () => {
    setCurrentProjectId(null);
    setBusinessInfo({
      businessName: "",
      industry: "",
      landingPageGoal: "",
      targetAudience: "",
      mainOffer: "",
      websiteUrl: "",
      logoUrl: ""
    });
    setSelectedTemplate("apex");
    setBrandSettings({
      primaryColor: "#1a1a1a",
      secondaryColor: "#f59e0b",
      fontStyle: "Modern Sans",
      layoutDensity: "Balanced",
      ctaButtonStyle: "rounded"
    });
    setGeneratedCopy(null);
    setCompletedSteps([]);
    setCurrentStep(1);
    toast.success("Ready to create a new landing page!");
  };

  const { data: profile } = useUserProfile();

  useEffect(() => {
    if (profile && !profile.is_admin) {
      toast.error("Access denied. This feature is for admins only.");
      navigate('/dashboard');
    }
  }, [profile, navigate]);

  // Fetch landing page projects
  const { data: projects, refetch: refetchProjects } = useQuery({
    queryKey: ['landing-page-projects', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('landing_page_projects')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user
  });

  // Get current project details
  const currentProject = projects?.find(p => p.id === currentProjectId);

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
          brand_colors: { primary: brandSettings.primaryColor, secondary: brandSettings.secondaryColor },
          font_style: brandSettings.fontStyle,
          layout_density: brandSettings.layoutDensity,
          cta_button_style: brandSettings.ctaButtonStyle,
          generated_copy: generatedCopy,
          status: 'draft'
        };

        if (currentProjectId) {
          await supabase
            .from('landing_page_projects')
            .update(projectData)
            .eq('id', currentProjectId);
        } else {
          const { data, error } = await supabase
            .from('landing_page_projects')
            .insert(projectData)
            .select()
            .single();
          if (error) throw error;
          if (data) setCurrentProjectId(data.id);
        }
      } catch (error) {
        console.error('Auto-save error:', error);
      }
    }, 3000);

    return () => clearTimeout(autoSave);
  }, [user, businessInfo, selectedTemplate, brandSettings, generatedCopy, currentProjectId, currentStep]);

  // Load project from URL parameter
  useEffect(() => {
    const loadProjectFromUrl = async () => {
      const projectId = searchParams.get('project');
      if (!projectId || !user) return;
      
      setIsLoadingProject(true);
      try {
        const { data: project, error } = await supabase
          .from('landing_page_projects')
          .select('*')
          .eq('id', projectId)
          .eq('user_id', user.id)
          .single();
        
        if (error) throw error;
        
        // Populate all fields
        setCurrentProjectId(project.id);
        setBusinessInfo({
          businessName: project.business_name || "",
          industry: project.industry || "",
          landingPageGoal: project.landing_page_goal || "",
          targetAudience: project.target_audience || "",
          mainOffer: project.main_offer || "",
          websiteUrl: project.website_url || "",
          logoUrl: project.logo_url || ""
        });
        
        setSelectedTemplate(project.template_id || "apex");
        
        if (project.brand_colors && typeof project.brand_colors === 'object' && 'primary' in project.brand_colors) {
          const brandColors = project.brand_colors as { primary?: string; secondary?: string };
          setBrandSettings({
            primaryColor: brandColors.primary || "#1a1a1a",
            secondaryColor: brandColors.secondary || "#f59e0b",
            fontStyle: project.font_style || "Modern Sans",
            layoutDensity: project.layout_density || "Balanced",
            ctaButtonStyle: project.cta_button_style || "rounded"
          });
        }
        
        if (project.generated_copy) {
          setGeneratedCopy(project.generated_copy);
          setCompletedSteps([1, 2]);
          setCurrentStep(3); // Go to preview
        } else {
          setCompletedSteps([1]);
          setCurrentStep(2); // Go to design step
        }
        
        setActiveTab("wizard");
        toast.success("Project loaded successfully!");
        
      } catch (error) {
        console.error('Failed to load project:', error);
        toast.error("Failed to load project");
      } finally {
        setIsLoadingProject(false);
      }
    };
    
    loadProjectFromUrl();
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
    
    // Auto-apply template colors if in auto mode
    if (useAutoColors) {
      const template = landingPageTemplates.find(t => t.id === templateId);
      if (template) {
        setBrandSettings(prev => ({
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
    // Trigger AI generation for specific section
    toast.info(`Regenerating ${section} section...`);
  };

  const deleteProject = async (id: string) => {
    try {
      const { error } = await supabase
        .from('landing_page_projects')
        .delete()
        .eq('id', id);
      if (error) throw error;
      toast.success("Project deleted");
      refetchProjects();
    } catch (error) {
      toast.error("Failed to delete project");
    }
  };

  if (!profile) {
    return <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
    </div>;
  }

  if (!profile.is_admin) {
    return null;
  }

  if (isLoadingProject) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading your landing page project...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Landing Page Studio</h1>
          <p className="text-muted-foreground">
            AI-Powered Landing Page & Funnel Generator
          </p>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="wizard">Create New</TabsTrigger>
            <TabsTrigger value="projects">My Landing Pages</TabsTrigger>
          </TabsList>

          <TabsContent value="wizard" className="space-y-8">
            <div className="flex justify-between items-center mb-4">
              <StepIndicator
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
              <BusinessInfoForm
                data={businessInfo}
                onChange={setBusinessInfo}
                onNext={handleNext}
              />
            )}

            {/* Step 2: Design & Copy */}
            {currentStep === 2 && (
              <div className="space-y-8">
                <Card className="p-6">
                  <h2 className="text-2xl font-bold mb-6">Choose Your Template</h2>
                  <TemplateGallery
                    selectedTemplateId={selectedTemplate}
                    onSelectTemplate={handleTemplateSelect}
                  />
                </Card>

                <BrandCustomization
                  settings={brandSettings}
                  onChange={setBrandSettings}
                  useAutoColors={useAutoColors}
                  onAutoColorsChange={setUseAutoColors}
                  templateName={landingPageTemplates.find(t => t.id === selectedTemplate)?.name}
                />

                <Card className="p-6">
                  <h2 className="text-2xl font-bold mb-4">Generate AI Copy</h2>
                  <p className="text-muted-foreground mb-6">
                    Our AI will create conversion-optimized copy for your entire landing page
                  </p>
                  <AIGenerateButton
                    businessInfo={businessInfo}
                    onGenerated={handleGeneratedCopy}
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
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
                <div className="lg:col-span-3">
                  <PreviewPanel
                    generatedCopy={generatedCopy}
                    brandSettings={brandSettings}
                    templateId={selectedTemplate}
                    landingPageId={currentProjectId || undefined}
                  />
                </div>

                <div className="lg:col-span-2 space-y-6">
                  <EditSectionsPanel
                    generatedCopy={generatedCopy}
                    onChange={setGeneratedCopy}
                    onRegenerateSection={handleRegenerateSection}
                  />

                  <PublishPanel
                    projectId={currentProjectId || ''}
                    businessName={businessInfo.businessName}
                    isPublished={currentProject?.is_published}
                    publicUrl={currentProject?.public_url || undefined}
                    slug={currentProject?.slug || undefined}
                    pageViews={currentProject?.page_views}
                  />

                  <ExportPanel
                    generatedCopy={generatedCopy}
                    brandSettings={brandSettings}
                    templateId={selectedTemplate}
                    businessName={businessInfo.businessName}
                  />

                  <Button variant="outline" onClick={handleBack} className="w-full">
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
                    <h2 className="text-2xl font-bold mb-2">My Landing Pages</h2>
                    <div className="flex gap-4 text-sm">
                      <div>Total: <span className="font-semibold">{projects?.length || 0}</span></div>
                      <div>Completed: <span className="font-semibold">{projects?.filter(p => p.status === 'completed').length || 0}</span></div>
                      <div>Drafts: <span className="font-semibold">{projects?.filter(p => p.status === 'draft').length || 0}</span></div>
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
                          <TableCell className="font-medium">{project.business_name}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {landingPageTemplates.find(t => t.id === project.template_id)?.name || project.template_id}
                            </Badge>
                          </TableCell>
                          <TableCell>{new Date(project.created_at).toLocaleDateString()}</TableCell>
                          <TableCell>
                            <Badge variant={project.status === 'completed' ? 'default' : 'secondary'}>
                              {project.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreVertical className="w-4 h-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>
                                  <Eye className="w-4 h-4 mr-2" />
                                  Preview
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Download className="w-4 h-4 mr-2" />
                                  Download HTML
                                </DropdownMenuItem>
                                <DropdownMenuItem>
                                  <Copy className="w-4 h-4 mr-2" />
                                  Duplicate
                                </DropdownMenuItem>
                                <DropdownMenuItem 
                                  className="text-destructive"
                                  onClick={() => deleteProject(project.id)}
                                >
                                  <Trash className="w-4 h-4 mr-2" />
                                  Delete
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {!projects || projects.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      No landing pages yet. Create your first one!
                    </div>
                  )}
                </Card>
              </TabsContent>

              <TabsContent value="leads">
                <LeadsSubmissionsTable userId={user?.id} />
              </TabsContent>
            </Tabs>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}