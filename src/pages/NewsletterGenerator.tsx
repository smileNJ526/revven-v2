import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Newspaper, Plus, Loader2 } from "lucide-react";
import { ProjectSelector } from "@/components/newsletter/ProjectSelector";
import { ProjectModal } from "@/components/newsletter/ProjectModal";
import { NewsFetcher } from "@/components/newsletter/NewsFetcher";
import { ArticleSelector } from "@/components/newsletter/ArticleSelector";
import { NewsletterPreview } from "@/components/newsletter/NewsletterPreview";
import { supabase } from "@/integrations/supabase/client";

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

      // Insert each project into the database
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

      // Clear localStorage after successful migration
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
        // Update existing project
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
        toast({ title: "✓ Project updated successfully" });
      } else {
        // Create new project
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
        toast({ title: "✓ Project saved successfully" });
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
      toast({ title: "✓ Project deleted" });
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
      toast({ title: "✓ Newsletter ready!" });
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
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">AI Newsletter Generator</h1>
          <p className="text-muted-foreground">
            Create engaging newsletters from trending news with AI-powered insights
          </p>
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Newspaper className="h-24 w-24 text-muted-foreground mb-6" />
            <h2 className="text-2xl font-semibold mb-2">No saved newsletter projects yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Create your first newsletter project to start generating AI-powered newsletters from trending news
            </p>
            <Button onClick={() => setIsModalOpen(true)} size="lg">
              <Plus className="mr-2 h-5 w-5" />
              Create Your First Newsletter Project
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

            {selectedProject && (
              <>
                <NewsFetcher
                  project={selectedProject}
                  onArticlesFetched={handleArticlesFetched}
                />

                {articles.length > 0 && (
                  <div className="grid lg:grid-cols-2 gap-6">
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

                    <div className="space-y-4">
                      <Button
                        onClick={handleGenerateNewsletter}
                        disabled={selectedArticles.size === 0 || isGenerating}
                        className="w-full"
                        size="lg"
                      >
                        {isGenerating ? "AI is crafting your newsletter..." : "Generate Newsletter"}
                      </Button>

                      {generatedNewsletter && (
                        <NewsletterPreview
                          newsletter={generatedNewsletter}
                          onRegenerate={handleGenerateNewsletter}
                        />
                      )}
                    </div>
                  </div>
                )}
              </>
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
