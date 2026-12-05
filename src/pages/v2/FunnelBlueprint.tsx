import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import { ArrowLeft, Waypoints, Moon, Sun, Lock, Loader2 } from "lucide-react";
import jsPDF from "jspdf";
import { ProjectGrid } from "@/components/v2/funnel-blueprint/ProjectGrid";
import { SetupWizard } from "@/components/v2/funnel-blueprint/SetupWizard";
import { GenerationProgress } from "@/components/v2/funnel-blueprint/GenerationProgress";
import { BlueprintDisplay } from "@/components/v2/funnel-blueprint/BlueprintDisplay";
import {
  GENERATION_STEPS,
  type WizardData,
  type FunnelProject,
} from "@/components/v2/funnel-blueprint/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

type ViewMode = "projects" | "wizard" | "generating" | "display";

export default function FunnelBlueprint() {
  const { user } = useAuth();
  const { data: profile, isLoading: profileLoading } = useUserProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [viewMode, setViewMode] = useState<ViewMode>("projects");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [generationStepIndex, setGenerationStepIndex] = useState(0);

  // Advance the estimated progress labels while a blueprint is generating.
  useEffect(() => {
    if (viewMode !== "generating") return;
    setGenerationStepIndex(0);
    const id = setInterval(() => {
      setGenerationStepIndex((i) =>
        Math.min(i + 1, GENERATION_STEPS.length - 1),
      );
    }, 13000);
    return () => clearInterval(id);
  }, [viewMode]);

  const entitled = !!(profile?.is_beast || profile?.is_admin);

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

      const { data, error } = await supabase.functions.invoke(
        "generate-funnel-blueprint",
        {
          body: {
            project_id: projectId,
            business_context: {
              business_name: projectData.business_name,
              industry: projectData.industry,
              target_market: projectData.target_market,
              current_funnel_stage:
                projectData.current_funnel_stage || "no_funnel",
            },
            competitor_ids: projectData.selected_competitor_ids || [],
          },
        },
      );

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["funnel-blueprint-projects"],
      });
      // Refetch the active single-project query so its status flips to
      // "completed"; the sections query is gated on that status, so without this
      // the display view would stay stuck on its loading spinner.
      queryClient.invalidateQueries({
        queryKey: ["funnel-blueprint-project"],
      });
      queryClient.invalidateQueries({
        queryKey: ["funnel-blueprint-sections"],
      });
      toast({ title: "Blueprint generated successfully" });
      setViewMode("display");
    },
    onError: (error) => {
      toast({ title: "Failed to generate blueprint", variant: "destructive" });
      console.error(error);
      setViewMode("projects");
    },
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
      queryClient.invalidateQueries({
        queryKey: ["funnel-blueprint-projects"],
      });
      setSelectedProjectId(project.id);
      generateBlueprintMutation.mutate(project.id);
    },
    onError: (error) => {
      toast({ title: "Failed to create project", variant: "destructive" });
      console.error(error);
    },
  });

  const handleSetupComplete = (data: WizardData) => {
    createProjectMutation.mutate(data);
  };

  const handleSelectProject = (project: FunnelProject) => {
    setSelectedProjectId(project.id);
    setViewMode(project.status === "completed" ? "display" : "projects");
  };

  const handleExportPDF = () => {
    if (!selectedProject || !sections) return;

    const pdf = new jsPDF();
    let yPos = 20;

    pdf.setFontSize(20);
    pdf.text(selectedProject.name, 20, yPos);
    yPos += 10;

    pdf.setFontSize(12);
    pdf.text(selectedProject.business_name || "", 20, yPos);
    yPos += 20;

    pdf.setFontSize(16);
    pdf.text("Executive Summary", 20, yPos);
    yPos += 10;

    pdf.setFontSize(10);
    const summaryLines = pdf.splitTextToSize(
      selectedProject.executive_summary || "",
      170,
    );
    pdf.text(summaryLines, 20, yPos);

    pdf.save(`${selectedProject.name}-blueprint.pdf`);
    toast({ title: "Blueprint exported to PDF" });
  };

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-4">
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
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Waypoints className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] leading-tight text-foreground">
                Funnel Blueprint
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                Turn competitor intel into a funnel plan
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsDark((d) => !d)}
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        {profileLoading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !entitled ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Beast feature
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Funnel Blueprint Creator is exclusive to Beast tier members. It
              analyzes competitor funnels, emails, and offers to generate a
              data-driven blueprint for building high-converting funnels.
            </p>
            <Button asChild className="mt-6">
              <Link to="/v2/billing">Upgrade to Beast</Link>
            </Button>
          </div>
        ) : (
          <div className="mx-auto max-w-7xl">
            {viewMode === "projects" && (
              <ProjectGrid
                selectedProjectId={selectedProjectId}
                onSelectProject={handleSelectProject}
                onNewProject={() => setViewMode("wizard")}
                isDark={isDark}
              />
            )}

            {viewMode === "wizard" && (
              <SetupWizard
                onComplete={handleSetupComplete}
                onCancel={() => setViewMode("projects")}
                isDark={isDark}
              />
            )}

            {viewMode === "generating" && (
              <GenerationProgress
                currentStep={GENERATION_STEPS[generationStepIndex]}
              />
            )}

            {viewMode === "display" &&
              (selectedProject && sections ? (
                <BlueprintDisplay
                  project={selectedProject}
                  sections={sections}
                  onExport={handleExportPDF}
                  onBack={() => setViewMode("projects")}
                />
              ) : (
                <div className="flex items-center justify-center py-24 text-muted-foreground">
                  <Loader2 className="h-6 w-6 animate-spin" />
                </div>
              ))}
          </div>
        )}
      </main>
    </div>
  );
}
