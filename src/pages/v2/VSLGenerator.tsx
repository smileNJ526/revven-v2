import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Video, Plus, Database, Settings2, PenTool, CheckCircle2, Wand2, ArrowLeft, Moon, Sun } from "lucide-react";
import { ProjectSelector } from "@/components/v2/vsl-generator/ProjectSelector";
import { ProjectModal } from "@/components/v2/vsl-generator/ProjectModal";
import { ScriptDisplay } from "@/components/v2/vsl-generator/ScriptDisplay";
import { Link } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";

import "@/styles/v2-theme.css";

export interface VSLProject {
  id: string;
  projectName: string;
  mode: "simple" | "advanced";
  
  // Basic fields (both modes)
  productName: string;
  whatItDoes: string;
  monthlyPrice?: number;
  annualPrice?: number;
  targetAudience: string;
  mainBenefit: string;
  uniqueMechanism: string;
  mainProblem: string;
  whatTheyTried: string;
  dreamOutcome: string;
  vslLength: "10-12 min" | "12-15 min" | "15-20 min";
  tone: "Professional" | "Casual" | "Inspirational" | "Educational" | "Friendly";
  energyLevel: number;
  guarantee: "30 Days" | "60 Days" | "90 Days" | "Custom";
  
  // Advanced fields
  reviews?: string;
  marketSophistication?: number;
  secondaryPains?: string;
  objections?: string;
  languagePatterns?: string;
  bonuses?: string;
  paymentOptions?: string;
  scarcityElement?: string;
  riskReversal?: string;
  testimonialCount?: number;
  caseStudies?: string;
  authority?: string;
  scientificBacking?: string;
  openingStyle?: string;
  proofTypePriority?: string;
  closeStyle?: string;
  includeSections?: string[];
  
  generatedScript?: string;
  createdAt: string;
  updatedAt: string;
}

const FontInjector = () => (
  <style dangerouslySetInnerHTML={{__html: `
    @import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&family=Outfit:wght@100..900&display=swap');
  `}} />
);

const VSLGenerator = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<VSLProject[]>([]);

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);
  const [selectedProject, setSelectedProject] = useState<VSLProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<VSLProject | null>(null);
  const [generatedScript, setGeneratedScript] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStage, setGenerationStage] = useState("");

  useEffect(() => {
    if (user) {
      migrateLocalStorageProjects();
    }
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get("project");
    if (projectId && projects.length > 0) {
      const project = projects.find(p => p.id === projectId);
      if (project) {
        setSelectedProject(project);
        if (project.generatedScript) {
          setGeneratedScript(project.generatedScript);
        }
      }
    }
  }, [projects]);

  const migrateLocalStorageProjects = async () => {
    if (!user) return;

    // First, check localStorage for existing projects
    const stored = localStorage.getItem("revven_vsl_projects");
    if (stored) {
      try {
        const localProjects: VSLProject[] = JSON.parse(stored);
        
        // Migrate each project to database
        for (const project of localProjects) {
          await supabase.from("vsl_projects").insert({
            user_id: user.id,
            project_name: project.projectName,
            product_name: project.productName,
            target_audience: project.targetAudience,
            problem_solution: project.mainProblem,
            unique_mechanism: project.uniqueMechanism,
            tone: project.tone,
            generated_script: null,
          });
        }
        
        // Clear localStorage after successful migration
        localStorage.removeItem("revven_vsl_projects");
        toast({ 
          title: "Projects recovered!",
          description: "Your VSL projects have been saved to the database"
        });
      } catch (error) {
        console.error("Migration error:", error);
      }
    }

    // Load projects from database
    loadProjects();
  };

  const loadProjects = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("vsl_projects")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading projects:", error);
      return;
    }

    if (data) {
      const mappedProjects: VSLProject[] = data.map((p: any) => mapDbToProject(p));
      setProjects(mappedProjects);
      if (mappedProjects.length > 0 && !selectedProject) {
        setSelectedProject(mappedProjects[0]);
        if (data[0].generated_script) {
          setGeneratedScript(data[0].generated_script);
        }
      }
    }
  };

  const mapDbToProject = (p: any): VSLProject => ({
    id: p.id,
    projectName: p.project_name,
    mode: (p.mode as any) || "simple",
    productName: p.product_name,
    whatItDoes: p.what_it_does || "",
    monthlyPrice: p.monthly_price || undefined,
    annualPrice: p.annual_price || undefined,
    targetAudience: p.target_audience || "",
    mainBenefit: p.main_benefit || "",
    uniqueMechanism: p.unique_mechanism || "",
    mainProblem: p.problem_solution || "",
    whatTheyTried: p.what_they_tried || "",
    dreamOutcome: p.dream_outcome || "",
    vslLength: (p.vsl_length as any) || "12-15 min",
    tone: (p.tone as any) || "Professional",
    energyLevel: p.energy_level ?? 7,
    guarantee: (p.guarantee as any) || "30 Days",
    reviews: p.reviews || undefined,
    marketSophistication: p.market_sophistication || undefined,
    secondaryPains: p.secondary_pains || undefined,
    objections: p.objections || undefined,
    languagePatterns: p.language_patterns || undefined,
    bonuses: p.bonuses || undefined,
    paymentOptions: p.payment_options || undefined,
    scarcityElement: p.scarcity_element || undefined,
    riskReversal: p.risk_reversal || undefined,
    testimonialCount: p.testimonial_count || undefined,
    caseStudies: p.case_studies || undefined,
    authority: p.authority || undefined,
    scientificBacking: p.scientific_backing || undefined,
    openingStyle: p.opening_style || undefined,
    proofTypePriority: p.proof_type_priority || undefined,
    closeStyle: p.close_style || undefined,
    includeSections: p.include_sections || undefined,
    generatedScript: p.generated_script || undefined,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  });

  const handleSaveProject = async (project: Omit<VSLProject, "id" | "createdAt" | "updatedAt">) => {
    if (!user) return;

    const dbPayload = {
      project_name: project.projectName,
      product_name: project.productName,
      target_audience: project.targetAudience,
      problem_solution: project.mainProblem,
      unique_mechanism: project.uniqueMechanism,
      tone: project.tone,
      monthly_price: project.monthlyPrice,
      annual_price: project.annualPrice,
      mode: project.mode,
      what_it_does: project.whatItDoes || null,
      main_benefit: project.mainBenefit || null,
      what_they_tried: project.whatTheyTried || null,
      dream_outcome: project.dreamOutcome || null,
      vsl_length: project.vslLength,
      energy_level: project.energyLevel,
      guarantee: project.guarantee,
      reviews: project.reviews || null,
      market_sophistication: project.marketSophistication || null,
      secondary_pains: project.secondaryPains || null,
      objections: project.objections || null,
      language_patterns: project.languagePatterns || null,
      bonuses: project.bonuses || null,
      payment_options: project.paymentOptions || null,
      scarcity_element: project.scarcityElement || null,
      risk_reversal: project.riskReversal || null,
      testimonial_count: project.testimonialCount || null,
      case_studies: project.caseStudies || null,
      authority: project.authority || null,
      scientific_backing: project.scientificBacking || null,
      opening_style: project.openingStyle || null,
      proof_type_priority: project.proofTypePriority || null,
      close_style: project.closeStyle || null,
      include_sections: project.includeSections || null,
    };

    if (editingProject) {
      const { error } = await supabase
        .from("vsl_projects")
        .update({ ...dbPayload, updated_at: new Date().toISOString() })
        .eq("id", editingProject.id);

      if (error) {
        toast({ title: "Error updating project", variant: "destructive" });
        return;
      }

      toast({ title: "Project updated successfully" });
    } else {
      const { data, error } = await supabase
        .from("vsl_projects")
        .insert({ ...dbPayload, user_id: user.id })
        .select()
        .single();

      if (error) {
        toast({ title: "Error saving project", variant: "destructive" });
        return;
      }

      toast({ title: "Project saved successfully" });
    }

    const previousSelectedId = editingProject?.id || null;
    await loadProjects();
    
    if (previousSelectedId) {
      const { data: refreshed } = await supabase
        .from("vsl_projects")
        .select("*")
        .eq("id", previousSelectedId)
        .single();
      if (refreshed) {
        const mapped = mapDbToProject(refreshed);
        setSelectedProject(mapped);
      }
    }
    
    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    const { error } = await supabase
      .from("vsl_projects")
      .delete()
      .eq("id", projectId);

    if (error) {
      toast({ title: "Error deleting project", variant: "destructive" });
      return;
    }

    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
      setGeneratedScript("");
    }
    
    await loadProjects();
    toast({ title: "Project deleted" });
  };

  const handleGenerateScript = async () => {
    if (!selectedProject) return;

    setIsGenerating(true);
    setGeneratedScript("");
    
    const stages = [
      "Analyzing Audience",
      "Crafting Hook",
      "Building Story Arc",
      "Developing Proof",
      "Creating Offer",
      "Writing Close"
    ];

    let stageIndex = 0;
    const progressInterval = setInterval(() => {
      stageIndex = (stageIndex + 1) % stages.length;
      setGenerationStage(stages[stageIndex]);
      setGenerationProgress((prev) => Math.min(prev + 15, 95));
    }, 10000);

    try {
      const { data, error } = await supabase.functions.invoke('generate-vsl-script', {
        body: { project: selectedProject }
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);
        
        if (selectedProject) {
          await supabase
            .from("vsl_projects")
            .update({ generated_script: data.script })
            .eq("id", selectedProject.id);
        }
        
        toast({ title: "VSL script ready!" });
      } else {
        throw new Error("No script data received");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error("VSL generation error:", error);
      toast({
        title: "Unable to generate script",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
      setGenerationStage("");
    }
  };

  const handleRefineScript = async (refinementPrompt: string) => {
    if (!generatedScript || !selectedProject) return;

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-vsl-script', {
        body: {
          project: selectedProject,
          existingScript: generatedScript,
          refinement: refinementPrompt
        }
      });

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);
        
        // Update database with refined script
        await supabase
          .from("vsl_projects")
          .update({ generated_script: data.script })
          .eq("id", selectedProject.id);

        toast({ title: "Script refined!" });
      }
    } catch (error) {
      console.error("Refinement error:", error);
      toast({
        title: "Unable to refine script",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={`v2-theme ${isDark ? "dark" : ""} min-h-screen bg-background text-foreground font-sans flex flex-col relative selection:bg-primary/20`}>
      <FontInjector />
      
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              asChild
              className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
            >
              <Link to="/v2/tools" aria-label="Back to Tools">
                <ArrowLeft />
                <span className="hidden sm:inline">Back to Tools</span>
              </Link>
            </Button>
            <div className="h-6 w-px bg-border/60" aria-hidden="true" />
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Video className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">VSL Generator</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-1 justify-end max-w-md">
            {projects.length > 0 && (
              <div className="flex-1 min-w-0 hidden md:block">
                <ProjectSelector
                  projects={projects}
                  selectedProject={selectedProject}
                  onSelectProject={setSelectedProject}
                  onEditProject={(project) => {
                    setEditingProject(project);
                    setIsModalOpen(true);
                  }}
                  onDeleteProject={handleDeleteProject}
                />
              </div>
            )}
            <Button onClick={() => {
              setEditingProject(null);
              setIsModalOpen(true);
            }} size="sm" className="shrink-0 rounded-full px-4 font-medium shadow-sm">
              <Plus className="mr-1.5 h-4 w-4" />
              New Project
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDark((d) => !d)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {/* Mobile Selector */}
        {projects.length > 0 && (
          <div className="md:hidden border-t border-border/40 p-3 bg-background">
            <ProjectSelector
              projects={projects}
              selectedProject={selectedProject}
              onSelectProject={setSelectedProject}
              onEditProject={(project) => {
                setEditingProject(project);
                setIsModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 md:px-6 py-8">
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center max-w-lg mx-auto animate-in fade-in zoom-in-95 duration-500">
            <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 shadow-sm border border-primary/20">
              <Video className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-3 tracking-tight">No VSL projects yet</h2>
            <p className="text-muted-foreground mb-8 text-sm leading-relaxed">
              Create high-converting Video Sales Letters using proven copywriting frameworks and deep psychology. Set up your first product context to begin.
            </p>
            <Button onClick={() => {
              setEditingProject(null);
              setIsModalOpen(true);
            }} size="lg" className="rounded-full px-8 shadow-sm text-sm">
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Config */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6 animate-in slide-in-from-left-4 duration-500">
              {selectedProject && (
                <>
                  <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold flex items-center gap-2 text-sm">
                        <Settings2 className="h-4 w-4 text-primary" />
                        Project Context
                      </h3>
                      <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs font-medium bg-secondary/50 hover:bg-secondary" onClick={() => {
                        setEditingProject(selectedProject);
                        setIsModalOpen(true);
                      }}>
                        Edit Settings
                      </Button>
                    </div>
                    
                    <div className="space-y-4 pt-1">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Product</p>
                        <p className="text-sm font-medium text-foreground">{selectedProject.productName}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Target Length</p>
                          <p className="text-sm font-medium text-foreground">{selectedProject.vslLength}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Mode</p>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            selectedProject.mode === 'advanced' 
                              ? 'bg-primary/10 text-primary border border-primary/20' 
                              : 'bg-muted text-muted-foreground border border-border/50'
                          }`}>
                            {selectedProject.mode}
                          </span>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Tone</p>
                        <p className="text-sm font-medium text-foreground">{selectedProject.tone}</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-card border border-border/60 p-5 shadow-sm">
                    {isGenerating ? (
                      <div className="space-y-4">
                        <div className="flex justify-between text-sm font-medium">
                          <span className="text-muted-foreground">Drafting script...</span>
                          <span className="text-primary">{Math.round(generationProgress)}%</span>
                        </div>
                        <Progress value={generationProgress} className="h-2" />
                        <p className="text-xs text-center text-muted-foreground animate-pulse font-medium">
                          {generationStage || "Analyzing context..."}
                        </p>
                      </div>
                    ) : (
                      <Button onClick={handleGenerateScript} className="w-full h-11 text-sm font-semibold shadow-sm transition-all" size="lg">
                        <Wand2 className="mr-2 h-4 w-4" />
                        Generate Script
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Desk */}
            <div className="lg:col-span-8 min-h-[500px] animate-in slide-in-from-right-4 duration-500">
              {selectedProject && !generatedScript && !isGenerating && (
                <div className="flex flex-col items-center justify-center h-full min-h-[500px] text-center border-2 border-dashed border-border/60 rounded-2xl bg-secondary/10 px-6">
                  <div className="h-16 w-16 rounded-2xl bg-secondary flex items-center justify-center mb-6 shadow-sm border border-border/50">
                    <PenTool className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h2 className="text-xl font-semibold mb-2">Ready for production</h2>
                  <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
                    Your product context is set. Click generate to have AI write a complete, structured video sales letter script engineered to convert.
                  </p>
                </div>
              )}

              {isGenerating && !generatedScript && (
                <div className="space-y-6 animate-pulse">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
                    <div className="space-y-2 w-full">
                      <div className="h-8 w-48 bg-muted/60 rounded-md" />
                      <div className="h-4 w-32 bg-muted/40 rounded-md" />
                    </div>
                  </div>
                  <div className="h-[400px] w-full bg-muted/60 rounded-xl" />
                </div>
              )}

              {generatedScript && (
                <ScriptDisplay
                  script={generatedScript}
                  project={selectedProject}
                  onRegenerate={handleGenerateScript}
                  onRefine={handleRefineScript}
                  isGenerating={isGenerating}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <ProjectModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSave={handleSaveProject}
        editingProject={editingProject}
      />
    </div>
  );
};

export default VSLGenerator;
