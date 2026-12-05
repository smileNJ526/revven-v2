import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Link } from "react-router";
import { ProjectSelector } from "@/components/funnel-blueprint/ProjectSelector";
import { SetupWizard } from "@/components/funnel-blueprint/SetupWizard";
import { GenerationProgress } from "@/components/funnel-blueprint/GenerationProgress";
import { BlueprintDisplay } from "@/components/funnel-blueprint/BlueprintDisplay";
import { toast } from "sonner";
import jsPDF from "jspdf";

type ViewMode = "projects" | "wizard" | "generating" | "display";

const FunnelBlueprintCreator = () => {
  const { user } = useAuth();
  const { data: profile } = useUserProfile();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<ViewMode>("projects");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [generationStep, setGenerationStep] = useState("Analyzing competitor funnels...");

  // Check Beast access
  if (!profile?.is_beast) {
    return (
      <div className="container mx-auto p-6 max-w-4xl">
        <Alert>
          <AlertDescription>
            <div className="space-y-4">
              <p className="font-semibold">Funnel Blueprint Creator is exclusive to Beast tier members.</p>
              <p className="text-sm">
                This strategic tool analyzes your competitors' funnels, emails, and offers to generate 
                a data-driven blueprint for building high-converting funnels.
              </p>
              <Link to="/pro">
                <Button>Upgrade to Beast</Button>
              </Link>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const { data: selectedProject } = useQuery({
    queryKey: ["funnel-blueprint-project", selectedProjectId],
    queryFn: async () => {
      if (!selectedProjectId) return null;

      const { data, error } = await supabase
        .from("funnel_blueprint_projects")
        .select("*")
        .eq("id", selectedProjectId)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!selectedProjectId,
  });

  const { data: sections } = useQuery({
    queryKey: ["funnel-blueprint-sections", selectedProjectId],
    queryFn: async () => {
      if (!selectedProjectId) return [];

      const { data, error } = await supabase
        .from("funnel_blueprint_sections")
        .select("*")
        .eq("project_id", selectedProjectId)
        .order("section_order");

      if (error) throw error;
      return data;
    },
    enabled: !!selectedProjectId && selectedProject?.status === "completed",
  });

  const createProjectMutation = useMutation({
    mutationFn: async (projectData: any) => {
      const { data, error } = await supabase
        .from("funnel_blueprint_projects")
        .insert({
          user_id: user!.id,
          ...projectData,
          status: "draft",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["funnel-blueprint-projects"] });
      setSelectedProjectId(project.id);
      generateBlueprintMutation.mutate(project.id);
    },
    onError: (error) => {
      toast.error("Failed to create project");
      console.error(error);
    },
  });

  const generateBlueprintMutation = useMutation({
    mutationFn: async (projectId: string) => {
      setViewMode("generating");

      const project = await supabase
        .from("funnel_blueprint_projects")
        .select("*")
        .eq("id", projectId)
        .single();

      if (project.error) throw project.error;

      const projectData = project.data as any;
      
      const { data, error } = await supabase.functions.invoke("generate-funnel-blueprint", {
        body: {
          project_id: projectId,
          business_context: {
            business_name: projectData.business_name,
            industry: projectData.industry,
            target_market: projectData.target_market,
            current_funnel_stage: projectData.current_funnel_stage || "no_funnel",
          },
          competitor_ids: projectData.selected_competitor_ids || [],
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["funnel-blueprint-projects"] });
      queryClient.invalidateQueries({ queryKey: ["funnel-blueprint-sections"] });
      toast.success("Blueprint generated successfully!");
      setViewMode("display");
    },
    onError: (error) => {
      toast.error("Failed to generate blueprint");
      console.error(error);
      setViewMode("projects");
    },
  });

  const handleSetupComplete = (data: any) => {
    createProjectMutation.mutate(data);
  };

  const handleSelectProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    const project = queryClient.getQueryData<any>(["funnel-blueprint-project", projectId]);
    if (project?.status === "completed") {
      setViewMode("display");
    }
  };

  const handleExportPDF = () => {
    if (!selectedProject || !sections) return;

    const pdf = new jsPDF();
    let yPos = 20;

    // Title
    pdf.setFontSize(20);
    pdf.text(selectedProject.name, 20, yPos);
    yPos += 10;

    pdf.setFontSize(12);
    pdf.text(selectedProject.business_name, 20, yPos);
    yPos += 20;

    // Executive Summary
    pdf.setFontSize(16);
    pdf.text("Executive Summary", 20, yPos);
    yPos += 10;

    pdf.setFontSize(10);
    const summaryLines = pdf.splitTextToSize(selectedProject.executive_summary, 170);
    pdf.text(summaryLines, 20, yPos);

    pdf.save(`${selectedProject.name}-blueprint.pdf`);
    toast.success("Blueprint exported to PDF");
  };

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      {viewMode === "projects" && (
        <ProjectSelector
          selectedProjectId={selectedProjectId}
          onSelectProject={handleSelectProject}
          onNewProject={() => setViewMode("wizard")}
        />
      )}

      {viewMode === "wizard" && (
        <SetupWizard
          onComplete={handleSetupComplete}
          onCancel={() => setViewMode("projects")}
        />
      )}

      {viewMode === "generating" && <GenerationProgress currentStep={generationStep} />}

      {viewMode === "display" && selectedProject && sections && (
        <BlueprintDisplay
          project={selectedProject}
          sections={sections}
          onExport={handleExportPDF}
        />
      )}
    </div>
  );
};

export default FunnelBlueprintCreator;
