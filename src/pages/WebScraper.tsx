import { useState, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Globe, Loader2 } from "lucide-react";
import { ProjectSelector } from "@/components/web-scraper/ProjectSelector";
import { ScrapeForm } from "@/components/web-scraper/ScrapeForm";
import { ContentDisplay } from "@/components/web-scraper/ContentDisplay";
import { AIAnalysis } from "@/components/web-scraper/AIAnalysis";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

export interface ScraperProject {
  id: string;
  projectName: string;
  defaultFormat: "Markdown" | "HTML" | "Both";
  extractMainContent: boolean;
  includeScreenshots: boolean;
  textOnly: boolean;
  savedUrls: string[];
  aiAnalysisEnabled: boolean;
  analysisInstructions: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScrapeResult {
  markdown: string;
  html: string;
  metadata: {
    title: string;
    description: string;
    sourceURL: string;
    statusCode: number;
    scrapedAt: string;
  };
  screenshot: string | null;
  success: boolean;
}

export default function WebScraper() {
  const { toast } = useToast();
  const [projects, setProjects] = useState<ScraperProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<ScraperProject | null>(null);
  const [scrapeResult, setScrapeResult] = useState<ScrapeResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    setIsLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setIsLoading(false);
        return;
      }

      // First, try to migrate any localStorage data
      await migrateLocalStorageData(user.id);

      const { data, error } = await supabase
        .from('scraper_projects')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      if (data) {
        const loadedProjects: ScraperProject[] = data.map((row) => ({
          id: row.id,
          projectName: row.project_name,
          defaultFormat: row.default_format as "Markdown" | "HTML" | "Both",
          extractMainContent: row.extract_main_content,
          includeScreenshots: row.include_screenshots,
          textOnly: row.text_only,
          savedUrls: (row.saved_urls as string[]) || [],
          aiAnalysisEnabled: row.ai_analysis_enabled,
          analysisInstructions: row.analysis_instructions || "",
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
        setProjects(loadedProjects);
        if (loadedProjects.length > 0) {
          setSelectedProject(loadedProjects[0]);
        }
      }
    } catch (error) {
      console.error('Error loading projects:', error);
      toast({
        title: "Error loading projects",
        description: "Could not load your scraper projects",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const migrateLocalStorageData = async (userId: string) => {
    const stored = localStorage.getItem("revven_scraper_projects");
    if (!stored) return;

    try {
      const localProjects = JSON.parse(stored) as ScraperProject[];
      if (localProjects.length === 0) return;

      // Insert each project into the database
      for (const project of localProjects) {
        const { error } = await supabase
          .from('scraper_projects')
          .insert({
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
          console.error('Error migrating project:', error);
        }
      }

      // Clear localStorage after successful migration
      localStorage.removeItem("revven_scraper_projects");
      toast({
        title: "Projects migrated",
        description: `${localProjects.length} project(s) moved to cloud storage`,
      });
    } catch (error) {
      console.error('Error parsing localStorage data:', error);
    }
  };

  const handleSaveProject = async (project: ScraperProject) => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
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
        // Update existing project
        const { error } = await supabase
          .from('scraper_projects')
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
          .eq('id', project.id);

        if (error) throw error;

        const updatedProjects = [...projects];
        updatedProjects[existingIndex] = { ...project, updatedAt: new Date().toISOString() };
        setProjects(updatedProjects);
      } else {
        // Create new project
        const { data, error } = await supabase
          .from('scraper_projects')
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

        const newProject: ScraperProject = {
          id: data.id,
          projectName: data.project_name,
          defaultFormat: data.default_format as "Markdown" | "HTML" | "Both",
          extractMainContent: data.extract_main_content,
          includeScreenshots: data.include_screenshots,
          textOnly: data.text_only,
          savedUrls: (data.saved_urls as string[]) || [],
          aiAnalysisEnabled: data.ai_analysis_enabled,
          analysisInstructions: data.analysis_instructions || "",
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setProjects([newProject, ...projects]);
        setSelectedProject(newProject);
      }

      toast({
        title: "✓ Project saved successfully",
        description: `"${project.projectName}" is ready to use`,
      });
    } catch (error) {
      console.error('Error saving project:', error);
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
        .from('scraper_projects')
        .delete()
        .eq('id', projectId);

      if (error) throw error;

      const updatedProjects = projects.filter((p) => p.id !== projectId);
      setProjects(updatedProjects);
      
      if (selectedProject?.id === projectId) {
        setSelectedProject(updatedProjects[0] || null);
      }

      toast({
        title: "✓ Project deleted",
        description: "Scraper project has been deleted successfully",
      });
    } catch (error) {
      console.error('Error deleting project:', error);
      toast({
        title: "Error deleting project",
        description: "Could not delete your project",
        variant: "destructive",
      });
    }
  };

  const handleScrapeComplete = (result: ScrapeResult) => {
    setScrapeResult(result);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Web Page Scraper
          </h1>
          <p className="text-muted-foreground">
            Extract clean content from any webpage with Firecrawl and optional AI-powered analysis
          </p>
        </div>

        {projects.length === 0 ? (
          <Card className="glass-card p-12">
            <div className="text-center">
              <Globe className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
              <h2 className="text-2xl font-semibold mb-2">No saved scraper projects yet</h2>
              <p className="text-muted-foreground mb-6">
                Create your first project to start scraping web pages with Firecrawl
              </p>
              <ProjectSelector
                projects={projects}
                selectedProject={selectedProject}
                onSelectProject={setSelectedProject}
                onSaveProject={handleSaveProject}
                onDeleteProject={handleDeleteProject}
              />
            </div>
          </Card>
        ) : (
          <>
            <Card className="glass-card mb-6">
              <div className="p-6">
                <ProjectSelector
                  projects={projects}
                  selectedProject={selectedProject}
                  onSelectProject={setSelectedProject}
                  onSaveProject={handleSaveProject}
                  onDeleteProject={handleDeleteProject}
                />
              </div>
            </Card>

            {selectedProject && (
              <>
                <ScrapeForm
                  project={selectedProject}
                  onScrapeComplete={handleScrapeComplete}
                />

                {scrapeResult && (
                  <>
                    <ContentDisplay scrapeResult={scrapeResult} />
                    
                    {selectedProject.aiAnalysisEnabled && (
                      <AIAnalysis
                        scrapeResult={scrapeResult}
                        project={selectedProject}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
