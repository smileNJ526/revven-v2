import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Video, Plus } from "lucide-react";
import { ProjectSelector } from "@/components/vsl/ProjectSelector";
import { ProjectModal } from "@/components/vsl/ProjectModal";
import { ScriptDisplay } from "@/components/vsl/ScriptDisplay";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";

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

const VSLGenerator = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<VSLProject[]>([]);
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
          title: "✓ Projects recovered!",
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

      toast({ title: "✓ Project updated successfully" });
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

      toast({ title: "✓ Project saved successfully" });
    }

    const previousSelectedId = editingProject?.id || null;
    await loadProjects();
    
    // Re-select the project that was just saved/edited so UI stays in sync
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
    toast({ title: "✓ Project deleted" });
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
        
        // Save the generated script to database
        if (selectedProject) {
          await supabase
            .from("vsl_projects")
            .update({ generated_script: data.script })
            .eq("id", selectedProject.id);
        }
        
        toast({ title: "✓ VSL script ready!" });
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
    if (!generatedScript) return;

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
        toast({ title: "✓ Script refined!" });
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
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">VSL Script Generator</h1>
          <p className="text-muted-foreground">
            Create High-Converting Video Sales Letters
          </p>
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Video className="h-24 w-24 text-muted-foreground mb-6" />
            <h2 className="text-2xl font-semibold mb-2">No saved VSL projects yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Generate professional video sales letter scripts in minutes
            </p>
            <Button onClick={() => setIsModalOpen(true)} size="lg">
              <Plus className="mr-2 h-5 w-5" />
              Create Your First VSL Project
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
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
              <Button onClick={() => setIsModalOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </div>

            {selectedProject && !generatedScript && (
              <div className="glass-card p-6">
                <h3 className="text-xl font-semibold mb-4">Selected Project</h3>
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <p className="text-sm text-muted-foreground">Product</p>
                    <p className="font-medium">{selectedProject.productName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Target Length</p>
                    <p className="font-medium">{selectedProject.vslLength}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Tone</p>
                    <p className="font-medium">{selectedProject.tone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Mode</p>
                    <p className="font-medium capitalize">
                      <span className={`px-2 py-1 rounded text-xs ${
                        selectedProject.mode === 'advanced' 
                          ? 'bg-primary/20 text-primary' 
                          : 'bg-secondary/50 text-secondary-foreground'
                      }`}>
                        {selectedProject.mode}
                      </span>
                    </p>
                  </div>
                </div>
                
                {isGenerating ? (
                  <div className="space-y-4">
                    <Progress value={generationProgress} className="w-full" />
                    <p className="text-center text-muted-foreground">
                      {generationStage || "Preparing..."}
                    </p>
                    <p className="text-xs text-center text-muted-foreground">
                      Estimated time: ~60-90 seconds
                    </p>
                  </div>
                ) : (
                  <Button onClick={handleGenerateScript} size="lg" className="w-full">
                    Generate VSL Script
                  </Button>
                )}
              </div>
            )}

            {generatedScript && (
              <ScriptDisplay
                script={generatedScript}
                project={selectedProject!}
                onRegenerate={handleGenerateScript}
                onRefine={handleRefineScript}
                isGenerating={isGenerating}
              />
            )}
          </div>
        )}

        <ProjectModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          onSave={handleSaveProject}
          editingProject={editingProject}
        />
      </div>
    </div>
  );
};

export default VSLGenerator;
