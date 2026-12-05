import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { SetupForm } from "@/components/coloring-book/SetupForm";
import { CoverGenerator } from "@/components/coloring-book/CoverGenerator";
import { PageGenerator } from "@/components/coloring-book/PageGenerator";
import { BookPreview } from "@/components/coloring-book/BookPreview";
import { ExportOptions } from "@/components/coloring-book/ExportOptions";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type Phase = 'setup' | 'cover' | 'generating' | 'preview' | 'export';

export interface ColoringBookProject {
  id?: string;
  title: string;
  authorName: string;
  theme: string;
  numPages: number;
  size: string;
  generationMode: 'automatic' | 'page-by-page';
  loraUrl?: string;
  loraTriggerPhrase?: string | null;
  bookCoverUrl?: string;
  uploadedImages?: File[];
  pages?: Array<{
    pageNumber: number;
    imageUrl: string;
    prompt?: string;
    rotation?: number;
  }>;
  status?: string;
}

const ColoringBookGenerator = () => {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [phase, setPhase] = useState<Phase>('setup');
  const [isLoading, setIsLoading] = useState(true);
  const [project, setProject] = useState<ColoringBookProject>({
    title: '',
    authorName: '',
    theme: 'animals',
    numPages: 15,
    size: '8.5x11',
    generationMode: 'automatic',
  });

  useEffect(() => {
    const loadProject = async () => {
      const projectId = searchParams.get('project');
      
      if (projectId) {
        try {
          const { data, error } = await supabase
            .from('coloring_book_projects')
            .select('*')
            .eq('id', projectId)
            .single();

          if (error) throw error;

          if (data) {
            const loadedProject: ColoringBookProject = {
              id: data.id,
              title: data.title,
              authorName: data.author_name,
              theme: data.theme,
              numPages: data.num_pages,
              size: data.size || '8.5x11',
              generationMode: ((data as any).generation_mode as 'automatic' | 'page-by-page') || 'automatic',
              loraUrl: (data as any).lora_url || undefined,
              loraTriggerPhrase: (data as any).lora_trigger_phrase || undefined,
              bookCoverUrl: data.book_cover_url || undefined,
              pages: data.pages ? JSON.parse(JSON.stringify(data.pages)) : undefined,
              status: data.status,
            };

            setProject(loadedProject);

            if (loadedProject.pages && loadedProject.pages.length > 0) {
              setPhase('preview');
            } else {
              setPhase('setup');
            }
          }
        } catch (error) {
          console.error('Error loading project:', error);
          toast({
            title: "Error loading project",
            description: "Could not load the coloring book project",
            variant: "destructive",
          });
        }
      }
      
      setIsLoading(false);
    };

    loadProject();
  }, [searchParams, toast]);

  // Save to database instead of localStorage to avoid quota issues
  useEffect(() => {
    const saveProject = async () => {
      if (!project.id) return;
      
      try {
        await supabase
          .from('coloring_book_projects')
          .update({
            title: project.title,
            author_name: project.authorName,
            theme: project.theme,
            num_pages: project.numPages,
            generation_mode: project.generationMode,
            lora_url: project.loraUrl,
            lora_trigger_phrase: project.loraTriggerPhrase,
            book_cover_url: project.bookCoverUrl,
            pages: project.pages,
            status: phase,
          })
          .eq('id', project.id);
      } catch (error) {
        console.error('Error saving project:', error);
      }
    };

    if (project.id) {
      saveProject();
    }
  }, [project, phase]);

  const updateProject = async (updates: Partial<ColoringBookProject>) => {
    setProject(prev => ({ ...prev, ...updates }));
    
    // Create project in database if it doesn't exist yet
    if (!project.id && updates.title) {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from('coloring_book_projects')
          .insert({
            user_id: user.id,
            title: updates.title || project.title,
            author_name: updates.authorName || project.authorName,
            theme: updates.theme || project.theme,
            num_pages: updates.numPages || project.numPages,
            generation_mode: updates.generationMode || project.generationMode,
            status: 'draft',
          })
          .select()
          .single();

        if (error) throw error;
        if (data) {
          setProject(prev => ({ ...prev, id: data.id }));
        }
      } catch (error) {
        console.error('Error creating project:', error);
      }
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="text-center">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between max-w-3xl mx-auto">
            {['Setup', 'Cover', 'Generate', 'Preview', 'Export'].map((step, index) => {
              const stepPhases: Phase[] = ['setup', 'cover', 'generating', 'preview', 'export'];
              const currentIndex = stepPhases.indexOf(phase);
              const isActive = index === currentIndex;
              const isCompleted = index < currentIndex;
              
              return (
                <div key={step} className="flex items-center flex-1">
                  <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-colors ${
                    isActive ? 'border-primary bg-primary text-primary-foreground' :
                    isCompleted ? 'border-primary bg-primary/20 text-primary' :
                    'border-muted bg-muted text-muted-foreground'
                  }`}>
                    {isCompleted ? '✓' : index + 1}
                  </div>
                  <span className={`ml-2 text-sm font-medium ${
                    isActive || isCompleted ? 'text-foreground' : 'text-muted-foreground'
                  }`}>
                  {step}
                </span>
                {index < 4 && (
                  <div className={`flex-1 h-0.5 mx-4 ${
                    isCompleted ? 'bg-primary' : 'bg-muted'
                  }`} />
                )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Phase Content */}
        <div className="max-w-5xl mx-auto">
          {phase === 'setup' && (
            <SetupForm 
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                setPhase('cover');
              }}
            />
          )}

          {phase === 'cover' && (
            <CoverGenerator
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                updateProject({ pages: [] });
                setPhase('generating');
              }}
              onBack={() => setPhase('setup')}
            />
          )}
          
          {phase === 'generating' && (
            <PageGenerator
              project={project}
              onUpdate={updateProject}
              onComplete={() => setPhase('preview')}
            />
          )}
          
          {phase === 'preview' && (
            <BookPreview
              project={project}
              onUpdate={updateProject}
              onNext={() => setPhase('export')}
              onBack={() => setPhase('cover')}
            />
          )}
          
          {phase === 'export' && (
            <ExportOptions
              project={project}
              onBack={() => setPhase('preview')}
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default ColoringBookGenerator;
