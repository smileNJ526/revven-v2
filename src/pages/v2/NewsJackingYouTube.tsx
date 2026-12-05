import { useState, useEffect } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  ArrowLeft,
  Youtube,
  Moon,
  Sun,
  Plus,
  Sparkles,
  Check,
  Loader2,
} from "lucide-react";
import { ProjectBar } from "@/components/v2/news-jacking/ProjectBar";
import { ProjectModal } from "@/components/v2/news-jacking/ProjectModal";
import { NewsSelector } from "@/components/v2/news-jacking/NewsSelector";
import { ScriptTypeSelector } from "@/components/v2/news-jacking/ScriptTypeSelector";
import { ScriptDisplay } from "@/components/v2/news-jacking/ScriptDisplay";
import {
  SCRIPT_TYPE_LABELS,
  type NewsArticle,
  type ScriptType,
  type WorkflowStep,
  type YouTubeScriptProject,
} from "@/components/v2/news-jacking/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

const STEPS: { key: WorkflowStep; label: string }[] = [
  { key: "news", label: "Select news" },
  { key: "config", label: "Configure" },
  { key: "generate", label: "Script" },
];

const GENERATION_STAGES = [
  "Analyzing news story",
  "Crafting news-jack hook",
  "Building bridge to your niche",
  "Writing core content",
  "Adding engagement elements",
  "Generating thumbnails and tags",
];

export default function NewsJackingYouTube() {
  const { toast } = useToast();
  const { user } = useAuth();

  // Theme (shared across v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [projects, setProjects] = useState<YouTubeScriptProject[]>([]);
  const [selectedProject, setSelectedProject] =
    useState<YouTubeScriptProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] =
    useState<YouTubeScriptProject | null>(null);

  // Workflow state
  const [currentStep, setCurrentStep] = useState<WorkflowStep>("news");
  const [selectedNews, setSelectedNews] = useState<NewsArticle | null>(null);
  const [scriptType, setScriptType] = useState<ScriptType>("shorts");
  const [customAngle, setCustomAngle] = useState("");
  const [targetDuration, setTargetDuration] = useState("10-15 minutes");

  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStage, setGenerationStage] = useState("");
  const [generatedScript, setGeneratedScript] = useState("");
  const [generatedHooks, setGeneratedHooks] = useState<string[]>([]);
  const [thumbnailIdeas, setThumbnailIdeas] = useState<string[]>([]);
  const [seoTags, setSeoTags] = useState<string[]>([]);

  useEffect(() => {
    if (user) loadProjects();
  }, [user]);

  const loadProjects = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("youtube_script_projects")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading projects:", error);
      return;
    }

    if (data) {
      const mappedProjects: YouTubeScriptProject[] = data.map((p: any) => ({
        id: p.id,
        projectName: p.project_name,
        niche: p.niche,
        brandVoiceId: p.brand_voice_id,
        newsArticle: p.news_article_title
          ? {
              title: p.news_article_title,
              url: p.news_article_url,
              source: p.news_source,
              description: p.news_article_summary,
              publishedAt: p.news_published_at,
            }
          : undefined,
        scriptType: p.script_type,
        angle: p.angle,
        targetDuration: p.target_duration,
        generatedScript: p.generated_script,
        generatedHooks: p.generated_hooks,
        thumbnailIdeas: p.thumbnail_ideas,
        seoTags: p.seo_tags,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      }));
      setProjects(mappedProjects);
    }
  };

  const handleSaveProject = async (project: Partial<YouTubeScriptProject>) => {
    if (!user) return;

    if (editingProject) {
      const { error } = await supabase
        .from("youtube_script_projects")
        .update({
          project_name: project.projectName,
          niche: project.niche,
          brand_voice_id: project.brandVoiceId || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingProject.id);

      if (error) {
        toast({ title: "Error updating project", variant: "destructive" });
        return;
      }

      toast({ title: "Project updated" });
    } else {
      const { data, error } = await supabase
        .from("youtube_script_projects")
        .insert({
          user_id: user.id,
          project_name: project.projectName,
          niche: project.niche,
          brand_voice_id: project.brandVoiceId || null,
          script_type: "shorts",
        })
        .select()
        .single();

      if (error) {
        toast({ title: "Error saving project", variant: "destructive" });
        return;
      }

      toast({ title: "Project created" });

      if (data) {
        setSelectedProject({
          id: data.id,
          projectName: data.project_name,
          niche: data.niche,
          brandVoiceId: data.brand_voice_id,
          scriptType: data.script_type as ScriptType,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        });
        resetGenerationState();
        setScriptType("shorts");
        setCurrentStep("news");
      }
    }

    await loadProjects();
    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    const { error } = await supabase
      .from("youtube_script_projects")
      .delete()
      .eq("id", projectId);

    if (error) {
      toast({ title: "Error deleting project", variant: "destructive" });
      return;
    }

    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
      setCurrentStep("news");
      resetGenerationState();
    }

    await loadProjects();
    toast({ title: "Project deleted" });
  };

  const resetGenerationState = () => {
    setSelectedNews(null);
    setGeneratedScript("");
    setGeneratedHooks([]);
    setThumbnailIdeas([]);
    setSeoTags([]);
    setCustomAngle("");
  };

  const handleSelectProject = (project: YouTubeScriptProject) => {
    setSelectedProject(project);
    resetGenerationState();
    setScriptType(project.scriptType || "shorts");
    setTargetDuration(project.targetDuration || "10-15 minutes");

    if (project.generatedScript) {
      setSelectedNews(project.newsArticle || null);
      setCustomAngle(project.angle || "");
      setGeneratedScript(project.generatedScript);
      setGeneratedHooks(project.generatedHooks || []);
      setThumbnailIdeas(project.thumbnailIdeas || []);
      setSeoTags(project.seoTags || []);
      setCurrentStep("generate");
    } else {
      setCurrentStep("news");
    }
  };

  const handleNewsSelected = (article: NewsArticle) => {
    setSelectedNews(article);
    setCurrentStep("config");
  };

  const handleGenerateScript = async () => {
    if (!selectedProject || !selectedNews) return;

    setIsGenerating(true);
    setGeneratedScript("");
    setGenerationProgress(0);
    setGenerationStage(GENERATION_STAGES[0]);

    let stageIndex = 0;
    const progressInterval = setInterval(() => {
      stageIndex = (stageIndex + 1) % GENERATION_STAGES.length;
      setGenerationStage(GENERATION_STAGES[stageIndex]);
      setGenerationProgress((prev) => Math.min(prev + 15, 95));
    }, 8000);

    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-youtube-script",
        {
          body: {
            newsArticle: selectedNews,
            scriptType,
            niche: selectedProject.niche,
            angle: customAngle || undefined,
            targetDuration:
              scriptType === "long_form" ? targetDuration : undefined,
            brandVoiceId: selectedProject.brandVoiceId,
          },
        },
      );

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);
        setGeneratedHooks(data.hooks || []);
        setThumbnailIdeas(data.thumbnails || []);
        setSeoTags(data.tags || []);

        await supabase
          .from("youtube_script_projects")
          .update({
            news_article_title: selectedNews.title,
            news_article_url: selectedNews.url,
            news_article_summary: selectedNews.description,
            news_source: selectedNews.source,
            news_published_at: selectedNews.publishedAt,
            script_type: scriptType,
            angle: customAngle || null,
            target_duration: targetDuration,
            generated_script: data.script,
            generated_hooks: data.hooks,
            thumbnail_ideas: data.thumbnails,
            seo_tags: data.tags,
          })
          .eq("id", selectedProject.id);

        setCurrentStep("generate");
        toast({ title: "Script generated" });
      } else {
        throw new Error("No script data received");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error("Script generation error:", error);
      toast({
        title: "Unable to generate script",
        description: error.message || "Please try again.",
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
      const { data, error } = await supabase.functions.invoke(
        "generate-youtube-script",
        {
          body: {
            newsArticle: selectedNews,
            scriptType,
            niche: selectedProject.niche,
            brandVoiceId: selectedProject.brandVoiceId,
            existingScript: generatedScript,
            refinement: refinementPrompt,
          },
        },
      );

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);

        await supabase
          .from("youtube_script_projects")
          .update({ generated_script: data.script })
          .eq("id", selectedProject.id);

        toast({ title: "Script refined" });
      }
    } catch (error) {
      console.error("Refinement error:", error);
      toast({ title: "Unable to refine script", variant: "destructive" });
    } finally {
      setIsGenerating(false);
    }
  };

  const openCreateModal = () => {
    setEditingProject(null);
    setIsModalOpen(true);
  };

  const hasProjects = projects.length > 0;
  const showEmptyState = !hasProjects && !selectedProject;
  const currentStepIndex = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center gap-4">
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
              <Youtube className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] leading-tight text-foreground">
                News-Jacking YouTube
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                Turn trending news into scripts in your brand voice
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
        {showEmptyState ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Youtube className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Create your first news-jacking project
            </h2>
            <p className="mb-6 mt-2 text-sm leading-relaxed text-muted-foreground">
              A project saves your niche and brand voice, then turns trending news
              into ready-to-record YouTube scripts.
            </p>
            <Button onClick={openCreateModal} size="lg">
              <Plus className="mr-2 h-5 w-5" />
              Create project
            </Button>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl space-y-6">
            <ProjectBar
              projects={projects}
              selectedProject={selectedProject}
              onSelectProject={handleSelectProject}
              onNewProject={openCreateModal}
              onEditProject={(project) => {
                setEditingProject(project);
                setIsModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
              isDark={isDark}
            />

            {!selectedProject ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                  <Youtube className="h-7 w-7" />
                </div>
                <h2 className="mt-5 text-base font-semibold text-foreground">
                  Pick a project to get started
                </h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Select a project above to find news and generate a script, or
                  create a new one.
                </p>
              </div>
            ) : (
              <>
                {/* Step indicator */}
                <nav
                  aria-label="Progress"
                  className="flex flex-wrap items-center gap-2"
                >
                  {STEPS.map((step, idx) => {
                    const isActive = step.key === currentStep;
                    const isComplete = idx < currentStepIndex;
                    return (
                      <div
                        key={step.key}
                        className={cn(
                          "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors",
                          isActive
                            ? "border-primary bg-primary text-primary-foreground"
                            : isComplete
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border/60 bg-muted/40 text-muted-foreground",
                        )}
                      >
                        <span
                          className={cn(
                            "flex h-5 w-5 items-center justify-center rounded-full text-xs",
                            isActive
                              ? "bg-primary-foreground/20"
                              : isComplete
                                ? "bg-primary/20"
                                : "bg-background/60",
                          )}
                        >
                          {isComplete ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        {step.label}
                      </div>
                    );
                  })}
                </nav>

                {currentStep === "news" && (
                  <NewsSelector
                    key={selectedProject.id}
                    niche={selectedProject.niche}
                    onNewsSelected={handleNewsSelected}
                    isDark={isDark}
                  />
                )}

                {currentStep === "config" && selectedNews && (
                  <div className="space-y-6">
                    <section className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h2 className="text-base font-semibold text-foreground">
                            Selected article
                          </h2>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {selectedNews.source}
                          </p>
                          <p className="mt-1 font-medium text-foreground">
                            {selectedNews.title}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="shrink-0"
                          onClick={() => setCurrentStep("news")}
                        >
                          Change
                        </Button>
                      </div>
                    </section>

                    <ScriptTypeSelector
                      scriptType={scriptType}
                      onScriptTypeChange={setScriptType}
                      customAngle={customAngle}
                      onCustomAngleChange={setCustomAngle}
                      targetDuration={targetDuration}
                      onTargetDurationChange={setTargetDuration}
                      isDark={isDark}
                    />

                    {isGenerating ? (
                      <div className="space-y-4 rounded-2xl border border-border/60 bg-card p-6">
                        <div className="flex items-center gap-2 text-sm font-medium text-foreground">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          {generationStage || "Preparing..."}
                        </div>
                        <Progress value={generationProgress} className="w-full" />
                        <p className="text-xs text-muted-foreground">
                          This usually takes about 45-90 seconds.
                        </p>
                      </div>
                    ) : (
                      <Button
                        onClick={handleGenerateScript}
                        size="lg"
                        className="w-full"
                      >
                        <Sparkles className="mr-2 h-5 w-5" />
                        Generate {SCRIPT_TYPE_LABELS[scriptType]} script
                      </Button>
                    )}
                  </div>
                )}

                {currentStep === "generate" && generatedScript && (
                  <ScriptDisplay
                    script={generatedScript}
                    hooks={generatedHooks}
                    thumbnails={thumbnailIdeas}
                    tags={seoTags}
                    scriptType={scriptType}
                    onRegenerate={() => {
                      setCurrentStep("news");
                      resetGenerationState();
                    }}
                    onRefine={handleRefineScript}
                    isGenerating={isGenerating}
                  />
                )}
              </>
            )}
          </div>
        )}
      </main>

      <ProjectModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSave={handleSaveProject}
        editingProject={editingProject}
        isDark={isDark}
      />
    </div>
  );
}
