import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Youtube, Plus, Sparkles } from "lucide-react";
import { ProjectSelector } from "@/components/news-jacking/ProjectSelector";
import { ProjectModal } from "@/components/news-jacking/ProjectModal";
import { NewsSelector } from "@/components/news-jacking/NewsSelector";
import { ScriptTypeSelector } from "@/components/news-jacking/ScriptTypeSelector";
import { ScriptDisplay } from "@/components/news-jacking/ScriptDisplay";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";

export interface YouTubeScriptProject {
  id: string;
  projectName: string;
  niche: string;
  brandVoiceId?: string;
  brandVoiceName?: string;
  newsArticle?: {
    title: string;
    url: string;
    source: string;
    description?: string;
    publishedAt?: string;
  };
  scriptType: 'shorts' | 'long_form' | 'live';
  angle?: string;
  targetDuration?: string;
  generatedScript?: string;
  generatedHooks?: string[];
  thumbnailIdeas?: string[];
  seoTags?: string[];
  createdAt: string;
  updatedAt: string;
}

const NewsJackingYouTube = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<YouTubeScriptProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<YouTubeScriptProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<YouTubeScriptProject | null>(null);
  
  // Workflow state
  const [currentStep, setCurrentStep] = useState<'project' | 'news' | 'config' | 'generate'>('project');
  const [selectedNews, setSelectedNews] = useState<any>(null);
  const [scriptType, setScriptType] = useState<'shorts' | 'long_form' | 'live'>('shorts');
  const [customAngle, setCustomAngle] = useState('');
  const [targetDuration, setTargetDuration] = useState('10-15 minutes');
  
  // Generation state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStage, setGenerationStage] = useState("");
  const [generatedScript, setGeneratedScript] = useState<string>("");
  const [generatedHooks, setGeneratedHooks] = useState<string[]>([]);
  const [thumbnailIdeas, setThumbnailIdeas] = useState<string[]>([]);
  const [seoTags, setSeoTags] = useState<string[]>([]);

  useEffect(() => {
    if (user) {
      loadProjects();
    }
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
        newsArticle: p.news_article_title ? {
          title: p.news_article_title,
          url: p.news_article_url,
          source: p.news_source,
          description: p.news_article_summary,
          publishedAt: p.news_published_at,
        } : undefined,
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

      toast({ title: "✓ Project updated" });
    } else {
      const { data, error } = await supabase
        .from("youtube_script_projects")
        .insert({
          user_id: user.id,
          project_name: project.projectName,
          niche: project.niche,
          brand_voice_id: project.brandVoiceId || null,
          script_type: 'shorts',
        })
        .select()
        .single();

      if (error) {
        toast({ title: "Error saving project", variant: "destructive" });
        return;
      }

      toast({ title: "✓ Project created" });
      
      if (data) {
        setSelectedProject({
          id: data.id,
          projectName: data.project_name,
          niche: data.niche,
          brandVoiceId: data.brand_voice_id,
          scriptType: data.script_type as 'shorts' | 'long_form' | 'live',
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        });
        setCurrentStep('news');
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
      setCurrentStep('project');
      resetGenerationState();
    }
    
    await loadProjects();
    toast({ title: "✓ Project deleted" });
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
    
    if (project.generatedScript) {
      setGeneratedScript(project.generatedScript);
      setGeneratedHooks(project.generatedHooks || []);
      setThumbnailIdeas(project.thumbnailIdeas || []);
      setSeoTags(project.seoTags || []);
      setCurrentStep('generate');
    } else {
      setCurrentStep('news');
    }
  };

  const handleNewsSelected = (article: any) => {
    setSelectedNews(article);
    setCurrentStep('config');
  };

  const handleGenerateScript = async () => {
    if (!selectedProject || !selectedNews) return;

    setIsGenerating(true);
    setGeneratedScript("");
    
    const stages = [
      "Analyzing News Story",
      "Crafting News Jack Hook",
      "Building Bridge to Your Niche",
      "Writing Core Content",
      "Adding Engagement Elements",
      "Generating Thumbnails & Tags"
    ];

    let stageIndex = 0;
    const progressInterval = setInterval(() => {
      stageIndex = (stageIndex + 1) % stages.length;
      setGenerationStage(stages[stageIndex]);
      setGenerationProgress((prev) => Math.min(prev + 15, 95));
    }, 8000);

    try {
      const { data, error } = await supabase.functions.invoke('generate-youtube-script', {
        body: {
          newsArticle: selectedNews,
          scriptType,
          niche: selectedProject.niche,
          angle: customAngle || undefined,
          targetDuration: scriptType === 'long_form' ? targetDuration : undefined,
          brandVoiceId: selectedProject.brandVoiceId,
        }
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);
        setGeneratedHooks(data.hooks || []);
        setThumbnailIdeas(data.thumbnails || []);
        setSeoTags(data.tags || []);
        
        // Save to database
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
        
        setCurrentStep('generate');
        toast({ title: "✓ Script generated!" });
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
      const { data, error } = await supabase.functions.invoke('generate-youtube-script', {
        body: {
          newsArticle: selectedNews,
          scriptType,
          niche: selectedProject.niche,
          brandVoiceId: selectedProject.brandVoiceId,
          existingScript: generatedScript,
          refinement: refinementPrompt
        }
      });

      if (error) throw error;

      if (data?.script) {
        setGeneratedScript(data.script);
        
        await supabase
          .from("youtube_script_projects")
          .update({ generated_script: data.script })
          .eq("id", selectedProject.id);
        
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
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-red-500 to-orange-500 bg-clip-text text-transparent">
            News Jacking YouTube Script Writer
          </h1>
          <p className="text-muted-foreground">
            Turn trending news into viral YouTube content in your brand voice
          </p>
        </div>

        {/* Step Indicator */}
        {selectedProject && (
          <div className="flex gap-2 mb-6">
            {['news', 'config', 'generate'].map((step, idx) => (
              <div
                key={step}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm ${
                  currentStep === step
                    ? 'bg-primary text-primary-foreground'
                    : idx < ['news', 'config', 'generate'].indexOf(currentStep)
                    ? 'bg-primary/20 text-primary'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-background/20 flex items-center justify-center text-xs">
                  {idx + 1}
                </span>
                {step === 'news' && 'Select News'}
                {step === 'config' && 'Configure'}
                {step === 'generate' && 'Script'}
              </div>
            ))}
          </div>
        )}

        {projects.length === 0 && !selectedProject ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Youtube className="h-24 w-24 text-red-500/50 mb-6" />
            <h2 className="text-2xl font-semibold mb-2">Create Your First News Jacking Project</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Leverage trending news to create viral YouTube content that builds authority in your niche
            </p>
            <Button onClick={() => setIsModalOpen(true)} size="lg" className="bg-red-500 hover:bg-red-600">
              <Plus className="mr-2 h-5 w-5" />
              Create Project
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Project Selector */}
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
              <ProjectSelector
                projects={projects}
                selectedProject={selectedProject}
                onSelectProject={handleSelectProject}
                onEditProject={(project) => {
                  setEditingProject(project);
                  setIsModalOpen(true);
                }}
                onDeleteProject={handleDeleteProject}
              />
              <Button onClick={() => setIsModalOpen(true)} className="bg-red-500 hover:bg-red-600">
                <Plus className="mr-2 h-4 w-4" />
                New Project
              </Button>
            </div>

            {/* Step 1: News Selection */}
            {selectedProject && currentStep === 'news' && (
              <NewsSelector
                niche={selectedProject.niche}
                onNewsSelected={handleNewsSelected}
              />
            )}

            {/* Step 2: Script Configuration */}
            {selectedProject && currentStep === 'config' && selectedNews && (
              <div className="space-y-6">
                <div className="glass-card p-6">
                  <h3 className="text-lg font-semibold mb-2">Selected Article</h3>
                  <p className="text-muted-foreground text-sm mb-1">{selectedNews.source}</p>
                  <p className="font-medium">{selectedNews.title}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-2"
                    onClick={() => setCurrentStep('news')}
                  >
                    Change Article
                  </Button>
                </div>

                <ScriptTypeSelector
                  scriptType={scriptType}
                  onScriptTypeChange={setScriptType}
                  customAngle={customAngle}
                  onCustomAngleChange={setCustomAngle}
                  targetDuration={targetDuration}
                  onTargetDurationChange={setTargetDuration}
                />

                {isGenerating ? (
                  <div className="glass-card p-6 space-y-4">
                    <Progress value={generationProgress} className="w-full" />
                    <p className="text-center text-muted-foreground">
                      {generationStage || "Preparing..."}
                    </p>
                    <p className="text-xs text-center text-muted-foreground">
                      Estimated time: ~45-90 seconds
                    </p>
                  </div>
                ) : (
                  <Button
                    onClick={handleGenerateScript}
                    size="lg"
                    className="w-full bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600"
                  >
                    <Sparkles className="mr-2 h-5 w-5" />
                    Generate {scriptType === 'shorts' ? 'Shorts' : scriptType === 'long_form' ? 'Long-Form' : 'Live'} Script
                  </Button>
                )}
              </div>
            )}

            {/* Step 3: Generated Script */}
            {currentStep === 'generate' && generatedScript && (
              <ScriptDisplay
                script={generatedScript}
                hooks={generatedHooks}
                thumbnails={thumbnailIdeas}
                tags={seoTags}
                scriptType={scriptType}
                onRegenerate={() => {
                  setCurrentStep('news');
                  resetGenerationState();
                }}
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

export default NewsJackingYouTube;
