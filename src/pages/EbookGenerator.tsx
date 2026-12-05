import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router";
import { SetupForm } from "@/components/ebook/SetupForm";
import { RecentProjects } from "@/components/ebook/RecentProjects";
import { TitleSelector } from "@/components/ebook/TitleSelector";
import { CoverGenerator } from "@/components/ebook/CoverGenerator";
import { TOCEditor } from "@/components/ebook/TOCEditor";
import { ChapterGenerator } from "@/components/ebook/ChapterGenerator";
import { BookPreview } from "@/components/ebook/BookPreview";
import { ExportOptions } from "@/components/ebook/ExportOptions";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Save, Check, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlusCircle } from "lucide-react";

type Phase = 'setup' | 'title' | 'cover' | 'toc' | 'generating' | 'preview' | 'export';

export interface EbookProject {
  id?: string;
  topic: string;
  authorName: string;
  targetAudience: string;
  tone: string;
  language: string;
  numChapters: number;
  ctaEnabled: boolean;
  ctaText?: string;
  ctaUrl?: string;
  title?: string;
  kbId?: string;
  tableOfContents?: Array<{
    chapterNumber: number;
    title: string;
    description: string;
    keyPoints: string[];
  }>;
  chapters?: Array<{
    chapterNumber: number;
    title: string;
    content: string;
  }>;
  bookCoverUrl?: string;
  status?: string;
  shareSlug?: string | null;
}

const EbookGenerator = () => {
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const [phase, setPhase] = useState<Phase>('setup');
  const [isLoading, setIsLoading] = useState(true);
  const [project, setProject] = useState<EbookProject>({
    topic: '',
    authorName: '',
    targetAudience: '',
    tone: 'conversational',
    language: 'English',
    numChapters: 10,
    ctaEnabled: false,
  });

  // Load project from URL parameter only (no localStorage)
  useEffect(() => {
    const loadProject = async () => {
      const projectId = searchParams.get('project');
      
      if (projectId) {
        // Load from database
        try {
          const { data, error } = await supabase
            .from('ebook_projects')
            .select('*')
            .eq('id', projectId)
            .single();

          if (error) throw error;

          if (data) {
            const loadedProject: EbookProject = {
              id: data.id,
              topic: data.topic,
              authorName: data.author_name,
              targetAudience: data.target_audience,
              tone: data.tone,
              language: 'English', // Default to English for existing projects
              numChapters: data.table_of_contents ? JSON.parse(JSON.stringify(data.table_of_contents)).length : 10,
              ctaEnabled: data.cta_enabled,
              ctaText: data.cta_text || undefined,
              ctaUrl: data.cta_url || undefined,
              title: data.title,
              tableOfContents: data.table_of_contents ? JSON.parse(JSON.stringify(data.table_of_contents)) : undefined,
              chapters: data.chapters ? JSON.parse(JSON.stringify(data.chapters)) : undefined,
              bookCoverUrl: data.book_cover_url || undefined,
              status: data.status,
              shareSlug: data.share_slug,
            };

            setProject(loadedProject);

            // Set phase based on project state
            if (loadedProject.chapters && loadedProject.chapters.length > 0) {
              setPhase('preview');
            } else if (loadedProject.tableOfContents) {
              setPhase('toc');
            } else if (loadedProject.bookCoverUrl) {
              setPhase('toc');
            } else if (loadedProject.title) {
              setPhase('cover');
            } else {
              setPhase('setup');
            }
          }
        } catch (error) {
          console.error('Error loading project:', error);
          toast({
            title: "Error loading project",
            description: "Could not load the ebook project",
            variant: "destructive",
          });
        }
      }
      // No localStorage fallback - just start fresh if no project ID
      
      setIsLoading(false);
    };

    loadProject();
  }, [searchParams, toast]);

  // Auto-save state
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>('');

  const creatingRef = useRef(false);

  const persistToDatabase = useCallback(async (currentProject: EbookProject) => {
    // Nothing meaningful to save yet
    if (!currentProject.id && !currentProject.topic?.trim()) return;

    // Build the payload of fields to save
    const payload: Record<string, any> = {
      title: currentProject.title || 'Untitled eBook',
      chapters: currentProject.chapters || [],
      table_of_contents: currentProject.tableOfContents || [],
      book_cover_url: currentProject.bookCoverUrl || null,
      status: currentProject.status || 'draft',
      topic: currentProject.topic,
      author_name: currentProject.authorName || '',
      target_audience: currentProject.targetAudience || '',
      tone: currentProject.tone,
      cta_enabled: currentProject.ctaEnabled,
      cta_text: currentProject.ctaText || null,
      cta_url: currentProject.ctaUrl || null,
      updated_at: new Date().toISOString(),
    };

    // Skip if nothing changed
    const payloadHash = JSON.stringify(payload);
    if (payloadHash === lastSavedRef.current) return;

    setSaveStatus('saving');
    try {
      if (!currentProject.id) {
        // First autosave: create the draft row so nothing is lost from here on
        if (creatingRef.current) return;
        creatingRef.current = true;
        try {
          const { data: userData } = await supabase.auth.getUser();
          if (!userData.user) throw new Error('Not authenticated');

          const { data: created, error: insertError } = await supabase
            .from('ebook_projects')
            .insert({ ...payload, user_id: userData.user.id } as any)
            .select('id')
            .single();

          if (insertError) throw insertError;
          setProject(prev => (prev.id ? prev : { ...prev, id: created.id }));
        } finally {
          creatingRef.current = false;
        }
      } else {
        const { error } = await supabase
          .from('ebook_projects')
          .update(payload)
          .eq('id', currentProject.id);

        if (error) throw error;
      }

      lastSavedRef.current = payloadHash;
      setSaveStatus('saved');
      // Reset to idle after 3 seconds
      setTimeout(() => setSaveStatus(prev => prev === 'saved' ? 'idle' : prev), 3000);
    } catch (err) {
      console.error('Auto-save failed:', err);
      setSaveStatus('error');
      toast({
        title: "Failed to save changes",
        description: "Your edits couldn't be saved. Please try again.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const updateProject = (updates: Partial<EbookProject>) => {
    setProject(prev => {
      const next = { ...prev, ...updates };

      // Debounced auto-save (creates the draft row on first save)
      if (next.id || next.topic?.trim()) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          persistToDatabase(projectRef.current.id ? { ...projectRef.current, ...updates } : next);
        }, 2000);
      }

      return next;
    });
  };

  // Keep a ref to latest project for flush-on-exit
  const projectRef = useRef(project);
  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  // Flush pending save on unmount + beforeunload
  useEffect(() => {
    const flushSave = () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const current = projectRef.current;
      if (!current.id) return;

      // Build payload identical to persistToDatabase
      const payload: Record<string, any> = {
        title: current.title || '',
        chapters: current.chapters || [],
        table_of_contents: current.tableOfContents || [],
        book_cover_url: current.bookCoverUrl || null,
        status: current.status || 'draft',
        topic: current.topic,
        author_name: current.authorName,
        target_audience: current.targetAudience,
        tone: current.tone,
        cta_enabled: current.ctaEnabled,
        cta_text: current.ctaText || null,
        cta_url: current.ctaUrl || null,
        updated_at: new Date().toISOString(),
      };

      const payloadHash = JSON.stringify(payload);
      if (payloadHash === lastSavedRef.current) return;

      // Use sendBeacon for reliability during page unload
      const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/ebook_projects?id=eq.${current.id}`;
      const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
      try {
        // Try sendBeacon first (works during unload)
        const headers = {
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          'Authorization': `Bearer ${localStorage.getItem('sb-' + import.meta.env.VITE_SUPABASE_PROJECT_ID + '-auth-token')?.replace(/.*"access_token":"([^"]+)".*/, '$1') || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal',
        };
        // sendBeacon doesn't support custom headers, so fall back to fetch keepalive
        fetch(url, {
          method: 'PATCH',
          headers,
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Best effort
      }
    };

    const handleBeforeUnload = () => flushSave();
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Also flush on component unmount (SPA navigation)
      flushSave();
    };
  }, []);

  const startNewProject = () => {
    // Reset state for a new project
    setProject({
      topic: '',
      authorName: '',
      targetAudience: '',
      tone: 'conversational',
      language: 'English',
      numChapters: 10,
      ctaEnabled: false,
    });
    setPhase('setup');
    
    toast({
      title: "New project started",
      description: "You can now create a new eBook",
    });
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
        {/* Header with New Project Button */}
        <div className="mb-6 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold">eBook Generator</h1>
            {project.id && saveStatus !== 'idle' && (
              <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                saveStatus === 'saving' ? 'bg-muted text-muted-foreground' :
                saveStatus === 'saved' ? 'bg-primary/10 text-primary' :
                'bg-destructive/10 text-destructive'
              }`}>
                {saveStatus === 'saving' && <><Loader2 className="h-3 w-3 animate-spin" /> Saving...</>}
                {saveStatus === 'saved' && <><Check className="h-3 w-3" /> Saved</>}
                {saveStatus === 'error' && <><AlertCircle className="h-3 w-3" /> Save failed</>}
              </span>
            )}
          </div>
          <Button onClick={startNewProject} variant="outline" size="sm">
            <PlusCircle className="mr-2 h-4 w-4" />
            Start New Project
          </Button>
        </div>

        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="flex items-center justify-between max-w-4xl mx-auto">
            {['Setup', 'Title', 'Cover', 'TOC', 'Generate', 'Preview', 'Export'].map((step, index) => {
              const stepPhases: Phase[] = ['setup', 'title', 'cover', 'toc', 'generating', 'preview', 'export'];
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
                  {index < 6 && (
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
            <>
              {!searchParams.get('project') && <RecentProjects />}
              <SetupForm 
                project={project}
                onUpdate={updateProject}
                onNext={() => setPhase('title')}
              />
            </>
          )}
          
        {phase === 'title' && (
          <TitleSelector
            project={project}
            onUpdate={updateProject}
            onNext={() => setPhase('cover')}
            onBack={() => setPhase('setup')}
          />
        )}

        {phase === 'cover' && (
          <CoverGenerator
            project={project}
            onUpdate={updateProject}
            onNext={() => setPhase('toc')}
            onBack={() => setPhase('title')}
          />
        )}
          
          {phase === 'toc' && (
            <TOCEditor
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                // Clear old chapters when starting fresh generation
                updateProject({ chapters: [] });
                setPhase('generating');
              }}
              onBack={() => setPhase('cover')}
            />
          )}
          
          {phase === 'generating' && (
            <ChapterGenerator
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
              onBack={() => setPhase('generating')}
            />
          )}
          
        {phase === 'export' && (
          <ExportOptions 
            project={project} 
            onBack={() => setPhase('preview')}
            onUpdate={updateProject}
          />
        )}
        </div>
      </div>
    </div>
  );
};

export default EbookGenerator;
