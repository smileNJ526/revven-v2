import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft, Globe, Moon, Sun, Loader2, FileSearch } from "lucide-react";
import { ProjectBar } from "@/components/v2/web-scraper/ProjectBar";
import { ScrapeForm } from "@/components/v2/web-scraper/ScrapeForm";
import { ContentDisplay } from "@/components/v2/web-scraper/ContentDisplay";
import { AIAnalysis } from "@/components/v2/web-scraper/AIAnalysis";
import type { ScraperProject, ScrapeResult } from "@/components/v2/web-scraper/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function WebScraper() {
  const { toast } = useToast();

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [projects, setProjects] = useState<ScraperProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<ScraperProject | null>(
    null,
  );
  const [scrapeResult, setScrapeResult] = useState<ScrapeResult | null>(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  useEffect(() => {
    loadProjects();
  }, []);

  const mapRow = (row: any): ScraperProject => ({
    id: row.id,
    projectName: row.project_name,
    defaultFormat: row.default_format as ScraperProject["defaultFormat"],
    extractMainContent: row.extract_main_content,
    includeScreenshots: row.include_screenshots,
    textOnly: row.text_only,
    savedUrls: (row.saved_urls as string[]) || [],
    aiAnalysisEnabled: row.ai_analysis_enabled,
    analysisInstructions: row.analysis_instructions || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });

  const loadProjects = async () => {
    setIsLoadingProjects(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setIsLoadingProjects(false);
        return;
      }

      // First, try to migrate any localStorage data
      await migrateLocalStorageData(user.id);

      const { data, error } = await supabase
        .from("scraper_projects")
        .select("*")
        .order("updated_at", { ascending: false });

      if (error) throw error;

      if (data) {
        const loadedProjects = data.map(mapRow);
        setProjects(loadedProjects);
        if (loadedProjects.length > 0) {
          setSelectedProject(loadedProjects[0]);
        }
      }
    } catch (error) {
      console.error("Error loading projects:", error);
      toast({
        title: "Error loading projects",
        description: "Could not load your scraper projects",
        variant: "destructive",
      });
    } finally {
      setIsLoadingProjects(false);
    }
  };

  const migrateLocalStorageData = async (userId: string) => {
    const stored = localStorage.getItem("revven_scraper_projects");
    if (!stored) return;

    try {
      const localProjects = JSON.parse(stored) as ScraperProject[];
      if (localProjects.length === 0) return;

      for (const project of localProjects) {
        const { error } = await supabase.from("scraper_projects").insert({
          user_id: userId,
          project_name: project.projectName,
          default_format: project.defaultFormat,
          extract_main_content: project.extractMainContent,
          include_screenshots: project.includeScreenshots,
          text_only: project.textOnly,
          saved_urls: project.savedUrls,
          ai_analysis_enabled: project.aiAnalysisEnabled,
          analysis_instructions: project.analysisInstructions,
        });

        if (error) {
          console.error("Error migrating project:", error);
        }
      }

      localStorage.removeItem("revven_scraper_projects");
      toast({
        title: "Projects migrated",
        description: `${localProjects.length} project(s) moved to cloud storage`,
      });
    } catch (error) {
      console.error("Error parsing localStorage data:", error);
    }
  };

  const handleSaveProject = async (project: ScraperProject) => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast({
          title: "Not authenticated",
          description: "Please sign in to save projects",
          variant: "destructive",
        });
        return;
      }

      const existingIndex = projects.findIndex((p) => p.id === project.id);

      if (existingIndex >= 0) {
        const { error } = await supabase
          .from("scraper_projects")
          .update({
            project_name: project.projectName,
            default_format: project.defaultFormat,
            extract_main_content: project.extractMainContent,
            include_screenshots: project.includeScreenshots,
            text_only: project.textOnly,
            saved_urls: project.savedUrls,
            ai_analysis_enabled: project.aiAnalysisEnabled,
            analysis_instructions: project.analysisInstructions,
          })
          .eq("id", project.id);

        if (error) throw error;

        const saved = { ...project, updatedAt: new Date().toISOString() };
        setProjects((prev) =>
          prev.map((p) => (p.id === project.id ? saved : p)),
        );
        setSelectedProject((prev) => (prev?.id === project.id ? saved : prev));
      } else {
        const { data, error } = await supabase
          .from("scraper_projects")
          .insert({
            user_id: user.id,
            project_name: project.projectName,
            default_format: project.defaultFormat,
            extract_main_content: project.extractMainContent,
            include_screenshots: project.includeScreenshots,
            text_only: project.textOnly,
            saved_urls: project.savedUrls,
            ai_analysis_enabled: project.aiAnalysisEnabled,
            analysis_instructions: project.analysisInstructions,
          })
          .select()
          .single();

        if (error) throw error;

        const newProject = mapRow(data);
        setProjects((prev) => [newProject, ...prev]);
        setSelectedProject(newProject);
      }

      toast({
        title: "Project saved",
        description: `"${project.projectName}" is ready to use`,
      });
    } catch (error) {
      console.error("Error saving project:", error);
      toast({
        title: "Error saving project",
        description: "Could not save your project",
        variant: "destructive",
      });
    }
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const { error } = await supabase
        .from("scraper_projects")
        .delete()
        .eq("id", projectId);

      if (error) throw error;

      setProjects((prev) => prev.filter((p) => p.id !== projectId));

      if (selectedProject?.id === projectId) {
        const remaining = projects.filter((p) => p.id !== projectId);
        setSelectedProject(remaining[0] || null);
        setScrapeResult(null);
      }

      toast({
        title: "Project deleted",
        description: "Scraper project has been deleted successfully",
      });
    } catch (error) {
      console.error("Error deleting project:", error);
      toast({
        title: "Error deleting project",
        description: "Could not delete your project",
        variant: "destructive",
      });
    }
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
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] leading-tight text-foreground">
                Web Scraper
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                Extract clean content from any page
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
        {isLoadingProjects ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : projects.length === 0 ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Globe className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Create your first project
            </h2>
            <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">
              A project saves your scrape settings and favorite URLs so you can
              pull clean content from any page in one click.
            </p>
            <ProjectBar
              projects={projects}
              selectedProject={selectedProject}
              onSelectProject={setSelectedProject}
              onSaveProject={handleSaveProject}
              onDeleteProject={handleDeleteProject}
              isDark={isDark}
            />
          </div>
        ) : (
          <div className="mx-auto max-w-7xl space-y-6">
            <ProjectBar
              projects={projects}
              selectedProject={selectedProject}
              onSelectProject={(p) => {
                setSelectedProject(p);
                setScrapeResult(null);
              }}
              onSaveProject={handleSaveProject}
              onDeleteProject={handleDeleteProject}
              isDark={isDark}
            />

            {selectedProject && (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
                <div className="lg:sticky lg:top-28 lg:col-span-5">
                  <ScrapeForm
                    key={selectedProject.id}
                    project={selectedProject}
                    onScrapeComplete={setScrapeResult}
                    isDark={isDark}
                  />
                </div>

                <div className="space-y-6 lg:col-span-7">
                  {scrapeResult ? (
                    <>
                      <ContentDisplay scrapeResult={scrapeResult} />
                      {selectedProject.aiAnalysisEnabled && (
                        <AIAnalysis
                          scrapeResult={scrapeResult}
                          project={selectedProject}
                        />
                      )}
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <FileSearch className="h-7 w-7" />
                      </div>
                      <h2 className="mt-5 text-base font-semibold text-foreground">
                        Your scraped content will appear here
                      </h2>
                      <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                        Enter a URL and press Scrape page to pull clean markdown,
                        HTML, a screenshot, and page details.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
