import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Newspaper, Plus, Loader2, BookOpen, Sparkles, ArrowLeft, Moon, Sun } from "lucide-react";
import { ProjectSelector } from "@/components/v2/newsletter/ProjectSelector";
import { ProjectModal } from "@/components/v2/newsletter/ProjectModal";
import { NewsFetcher } from "@/components/v2/newsletter/NewsFetcher";
import { ArticleSelector } from "@/components/v2/newsletter/ArticleSelector";
import { NewsletterPreview } from "@/components/v2/newsletter/NewsletterPreview";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router";

import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "@fontsource/outfit/700.css";
import "@fontsource/geist-mono/400.css";
import "@/styles/v2-theme.css";

export interface NewsletterProject {
  id: string;
  projectName: string;
  newsletterName: string;
  industry: string;
  targetAudience: string;
  tone: "Professional" | "Casual" | "Witty" | "Educational" | "Inspirational";
  defaultArticles: number;
  defaultDateRange: "Today" | "Last 3 Days" | "Last Week" | "Last Month";
  brandContext?: string;
  kbId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NewsArticle {
  title: string;
  description: string;
  url: string;
  source: string;
  publishedAt: string;
  image?: string;
}

const NewsletterGenerator = () => {
  const { toast } = useToast();
  const [projects, setProjects] = useState<NewsletterProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<NewsletterProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<NewsletterProject | null>(null);
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [selectedArticles, setSelectedArticles] = useState<Set<number>>(new Set());
  const [generatedNewsletter, setGeneratedNewsletter] = useState<string>("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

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

      await migrateLocalStorageData(user.id);

      const { data, error } = await supabase
        .from('newsletter_projects')
        .select('*')
        .order('updated_at', { ascending: false });

      if (error) throw error;

      if (data) {
        const loadedProjects: NewsletterProject[] = data.map((row) => ({
          id: row.id,
          projectName: row.project_name,
          newsletterName: row.newsletter_name,
          industry: row.industry,
          targetAudience: row.target_audience,
          tone: row.tone as NewsletterProject["tone"],
          defaultArticles: row.default_articles,
          defaultDateRange: row.default_date_range as NewsletterProject["defaultDateRange"],
          brandContext: row.brand_context || undefined,
          kbId: row.kb_id || undefined,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }));
        setProjects(loadedProjects);
        if (loadedProjects.length > 0 && !selectedProject) {
          setSelectedProject(loadedProjects[0]);
        }
      }
    } catch (error) {
      console.error('Error loading projects:', error);
      toast({
        title: "Error loading projects",
        description: "Could not load your newsletter projects",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const migrateLocalStorageData = async (userId: string) => {
    const stored = localStorage.getItem("revven_newsletter_projects");
    if (!stored) return;

    try {
      const localProjects = JSON.parse(stored) as NewsletterProject[];
      if (localProjects.length === 0) return;

      for (const project of localProjects) {
        const { error } = await supabase
          .from('newsletter_projects')
          .insert({
            user_id: userId,
            project_name: project.projectName,
            newsletter_name: project.newsletterName,
            industry: project.industry,
            target_audience: project.targetAudience,
            tone: project.tone,
            default_articles: project.defaultArticles,
            default_date_range: project.defaultDateRange,
            brand_context: project.brandContext || null,
            kb_id: project.kbId || null,
          });

        if (error) {
          console.error('Error migrating project:', error);
        }
      }

      localStorage.removeItem("revven_newsletter_projects");
      toast({
        title: "Projects migrated",
        description: `${localProjects.length} project(s) moved to cloud storage`,
      });
    } catch (error) {
      console.error('Error parsing localStorage data:', error);
    }
  };

  const handleSaveProject = async (project: Omit<NewsletterProject, "id" | "createdAt" | "updatedAt">) => {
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

      if (editingProject) {
        const { error } = await supabase
          .from('newsletter_projects')
          .update({
            project_name: project.projectName,
            newsletter_name: project.newsletterName,
            industry: project.industry,
            target_audience: project.targetAudience,
            tone: project.tone,
            default_articles: project.defaultArticles,
            default_date_range: project.defaultDateRange,
            brand_context: project.brandContext || null,
            kb_id: project.kbId || null,
          })
          .eq('id', editingProject.id);

        if (error) throw error;

        const updatedProjects = projects.map((p) =>
          p.id === editingProject.id
            ? { ...project, id: editingProject.id, createdAt: editingProject.createdAt, updatedAt: new Date().toISOString() }
            : p
        );
        setProjects(updatedProjects);
        setSelectedProject(updatedProjects.find((p) => p.id === editingProject.id) || null);
        toast({ title: "Project updated successfully" });
      } else {
        const { data, error } = await supabase
          .from('newsletter_projects')
          .insert({
            user_id: user.id,
            project_name: project.projectName,
            newsletter_name: project.newsletterName,
            industry: project.industry,
            target_audience: project.targetAudience,
            tone: project.tone,
            default_articles: project.defaultArticles,
            default_date_range: project.defaultDateRange,
            brand_context: project.brandContext || null,
            kb_id: project.kbId || null,
          })
          .select()
          .single();

        if (error) throw error;

        const newProject: NewsletterProject = {
          id: data.id,
          projectName: data.project_name,
          newsletterName: data.newsletter_name,
          industry: data.industry,
          targetAudience: data.target_audience,
          tone: data.tone as NewsletterProject["tone"],
          defaultArticles: data.default_articles,
          defaultDateRange: data.default_date_range as NewsletterProject["defaultDateRange"],
          brandContext: data.brand_context || undefined,
          kbId: data.kb_id || undefined,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setProjects([newProject, ...projects]);
        setSelectedProject(newProject);
        toast({ title: "Project saved successfully" });
      }
    } catch (error) {
      console.error('Error saving project:', error);
      toast({
        title: "Error saving project",
        description: "Could not save your project",
        variant: "destructive",
      });
    }

    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const { error } = await supabase
        .from('newsletter_projects')
        .delete()
        .eq('id', projectId);

      if (error) throw error;

      const updatedProjects = projects.filter((p) => p.id !== projectId);
      setProjects(updatedProjects);
      if (selectedProject?.id === projectId) {
        setSelectedProject(updatedProjects[0] || null);
        setArticles([]);
        setSelectedArticles(new Set());
        setGeneratedNewsletter("");
      }
      toast({ title: "Project deleted" });
    } catch (error) {
      console.error('Error deleting project:', error);
      toast({
        title: "Error deleting project",
        description: "Could not delete your project",
        variant: "destructive",
      });
    }
  };

  const handleArticlesFetched = (fetchedArticles: NewsArticle[]) => {
    setArticles(fetchedArticles);
    const defaultSelected = new Set(
      fetchedArticles.slice(0, selectedProject?.defaultArticles || 5).map((_, i) => i)
    );
    setSelectedArticles(defaultSelected);
    setGeneratedNewsletter("");
  };

  const handleGenerateNewsletter = async () => {
    if (!selectedProject || selectedArticles.size === 0) return;

    setIsGenerating(true);
    const selectedArticleData = Array.from(selectedArticles).map((index) => articles[index]);

    try {
      const { data, error } = await supabase.functions.invoke("generate-newsletter", {
        body: {
          articles: selectedArticleData,
          project: {
            newsletterName: selectedProject.newsletterName,
            industry: selectedProject.industry,
            targetAudience: selectedProject.targetAudience,
            tone: selectedProject.tone,
            brandContext: selectedProject.brandContext,
            kbId: selectedProject.kbId,
          },
        },
      });

      if (error) throw error;
      if (!data?.newsletter) throw new Error("No newsletter returned");

      setGeneratedNewsletter(data.newsletter);
      toast({ title: "Newsletter draft ready" });
    } catch (error) {
      console.error("Newsletter generation error:", error);
      toast({
        title: "Unable to generate newsletter",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading) {
    return (
      <div className={`v2-theme ${isDark ? "dark" : ""} min-h-screen bg-background flex items-center justify-center`}>
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className={`v2-theme ${isDark ? "dark" : ""} min-h-[100dvh] bg-background text-foreground pb-24 selection:bg-primary/20 flex flex-col`}>
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-[1100px] mx-auto flex items-center gap-4">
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
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-sm">
              <Newspaper className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] text-foreground leading-tight">Newsletter Generator</h1>
              <p className="text-xs text-muted-foreground font-medium">Curate news into ready-to-send drafts</p>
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

      <div className="container mx-auto px-4 py-8 max-w-[1100px]">

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center border border-border rounded-xl bg-card/50 shadow-sm">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-border bg-background mb-4 shadow-sm">
              <BookOpen className="h-5 w-5 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-medium mb-2 tracking-tight">No projects configured</h2>
            <p className="text-[13px] md:text-sm text-muted-foreground mb-8 max-w-sm">
              Create your first project to define your target audience, preferred tone, and industry keywords.
            </p>
            <Button onClick={() => setIsModalOpen(true)} className="px-6 h-10">
              <Plus className="mr-2 h-4 w-4" />
              Create Project
            </Button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between p-4 bg-card border border-border rounded-xl shadow-sm">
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
              <Button onClick={() => setIsModalOpen(true)} variant="secondary" className="w-full md:w-auto shrink-0 bg-secondary/60 hover:bg-secondary h-10 border border-border/50">
                <Plus className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </div>

            {selectedProject && (
              <div className="space-y-8">
                <NewsFetcher
                  project={selectedProject}
                  onArticlesFetched={handleArticlesFetched}
                />

                {articles.length > 0 && (
                  <div className="grid lg:grid-cols-12 gap-8 items-start">
                    <div className="lg:col-span-8 space-y-6">
                      <ArticleSelector
                        articles={articles}
                        selectedArticles={selectedArticles}
                        onToggleArticle={(index) => {
                          const newSelected = new Set(selectedArticles);
                          if (newSelected.has(index)) {
                            newSelected.delete(index);
                          } else {
                            newSelected.add(index);
                          }
                          setSelectedArticles(newSelected);
                        }}
                        onSelectAll={() => {
                          setSelectedArticles(new Set(articles.map((_, i) => i)));
                        }}
                        onDeselectAll={() => {
                          setSelectedArticles(new Set());
                        }}
                      />
                    </div>

                    <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-28">
                      <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
                        <div className="flex flex-col gap-4 mb-2">
                          <div>
                            <h2 className="text-[15px] font-semibold mb-1.5 flex items-center gap-2 tracking-tight">
                              <Sparkles className="h-4 w-4 text-primary" />
                              Generate Draft
                            </h2>
                            <p className="text-[13px] text-muted-foreground leading-relaxed">
                              Synthesize {selectedArticles.size} selected articles in the tone of <span className="font-medium text-foreground">{selectedProject.newsletterName}</span>.
                            </p>
                          </div>
                          <Button
                            onClick={handleGenerateNewsletter}
                            disabled={selectedArticles.size === 0 || isGenerating}
                            className="w-full h-10 text-[13px] font-medium transition-all shadow-sm"
                          >
                            {isGenerating ? (
                              <>
                                <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                                Drafting...
                              </>
                            ) : (
                              "Generate Newsletter"
                            )}
                          </Button>
                        </div>

                        {generatedNewsletter && (
                          <div className="pt-5 border-t border-border mt-5">
                            <NewsletterPreview
                              newsletter={generatedNewsletter}
                              onRegenerate={handleGenerateNewsletter}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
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

export default NewsletterGenerator;
