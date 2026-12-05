import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router";
import { Save, Check, AlertCircle, Loader2, PlusCircle } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { V2SetupForm } from "@/components/v2/ebook/V2SetupForm";
import { V2RecentProjects } from "@/components/v2/ebook/V2RecentProjects";
import { V2TitleSelector } from "@/components/v2/ebook/V2TitleSelector";
import { V2CoverGenerator } from "@/components/v2/ebook/V2CoverGenerator";
import { V2TOCEditor } from "@/components/v2/ebook/V2TOCEditor";
import { V2ChapterGenerator } from "@/components/v2/ebook/V2ChapterGenerator";
import { V2BookPreview } from "@/components/v2/ebook/V2BookPreview";
import { V2ExportOptions } from "@/components/v2/ebook/V2ExportOptions";
import type { EbookProject, EbookPhase as Phase } from "@/components/v2/ebook/types";

/**
 * v2 port of src/pages/EbookGenerator.tsx
 * (Tools > "Non-Fiction Ebook Generator"; v1 route "/ebook-generator",
 * v2 route "/v2/ebook-generator").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - 7-phase machine ("setup" -> "title" -> "cover" -> "toc" -> "generating" ->
 *    "preview" -> "export") with the same progress indicator.
 *  - ?project= URL param loads an ebook_projects row, maps fields, and sets the
 *    resume phase from project state (chapters -> preview, TOC/cover -> toc,
 *    title -> cover, else setup).
 *  - Debounced (2s) DB auto-save once the project has a DB id, with the same
 *    payload; plus flush-on-unmount and beforeunload sendBeacon-style keepalive
 *    fetch (identical PATCH payload/headers) — kept verbatim.
 *  - Save status pill, "Start New Project" reset. Edge fns / tables identical.
 *
 * Restyle only: wrapped in V2Layout; useToast -> v2Toast; Select/Dialog portals
 * re-themed via useV2Shell portalClass. No confirmations added (v1 has none).
 * v1 files untouched.
 */

export default function V2EbookGenerator() {
  return (
    <V2Layout>
      <V2EbookGeneratorContent />
    </V2Layout>
  );
}

function V2EbookGeneratorContent() {
  const [searchParams] = useSearchParams();
  const { isDark } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [phase, setPhase] = useState<Phase>("setup");
  const [isLoading, setIsLoading] = useState(true);
  const [project, setProject] = useState<EbookProject>({
    topic: "",
    authorName: "",
    targetAudience: "",
    tone: "conversational",
    language: "English",
    numChapters: 10,
    ctaEnabled: false,
  });

  // Load project from URL parameter only (no localStorage)
  useEffect(() => {
    const loadProject = async () => {
      const projectId = searchParams.get("project");

      if (projectId) {
        // Load from database
        try {
          const { data, error } = await supabase
            .from("ebook_projects")
            .select("*")
            .eq("id", projectId)
            .single();

          if (error) throw error;

          if (data) {
            const loadedProject: EbookProject = {
              id: data.id,
              topic: data.topic,
              authorName: data.author_name,
              targetAudience: data.target_audience,
              tone: data.tone,
              language: "English", // Default to English for existing projects
              numChapters: data.table_of_contents
                ? JSON.parse(JSON.stringify(data.table_of_contents)).length
                : 10,
              ctaEnabled: data.cta_enabled,
              ctaText: data.cta_text || undefined,
              ctaUrl: data.cta_url || undefined,
              title: data.title,
              tableOfContents: data.table_of_contents
                ? JSON.parse(JSON.stringify(data.table_of_contents))
                : undefined,
              chapters: data.chapters
                ? JSON.parse(JSON.stringify(data.chapters))
                : undefined,
              bookCoverUrl: data.book_cover_url || undefined,
              status: data.status,
              shareSlug: data.share_slug,
            };

            setProject(loadedProject);

            // Set phase based on project state
            if (loadedProject.chapters && loadedProject.chapters.length > 0) {
              setPhase("preview");
            } else if (loadedProject.tableOfContents) {
              setPhase("toc");
            } else if (loadedProject.bookCoverUrl) {
              setPhase("toc");
            } else if (loadedProject.title) {
              setPhase("cover");
            } else {
              setPhase("setup");
            }
          }
        } catch (error) {
          console.error("Error loading project:", error);
          v2Toast.error({
            title: "Error loading project",
            description: "Could not load the ebook project",
          });
        }
      }
      // No localStorage fallback - just start fresh if no project ID

      setIsLoading(false);
    };

    loadProject();
  }, [searchParams]);

  // Auto-save state
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedRef = useRef<string>("");

  const persistToDatabase = useCallback(
    async (currentProject: EbookProject) => {
      if (!currentProject.id) return;

      // Build the payload of fields to save
      const payload: Record<string, any> = {
        title: currentProject.title || "",
        chapters: currentProject.chapters || [],
        table_of_contents: currentProject.tableOfContents || [],
        book_cover_url: currentProject.bookCoverUrl || null,
        status: currentProject.status || "draft",
        topic: currentProject.topic,
        author_name: currentProject.authorName,
        target_audience: currentProject.targetAudience,
        tone: currentProject.tone,
        cta_enabled: currentProject.ctaEnabled,
        cta_text: currentProject.ctaText || null,
        cta_url: currentProject.ctaUrl || null,
        updated_at: new Date().toISOString(),
      };

      // Skip if nothing changed
      const payloadHash = JSON.stringify(payload);
      if (payloadHash === lastSavedRef.current) return;

      setSaveStatus("saving");
      try {
        const { error } = await supabase
          .from("ebook_projects")
          .update(payload)
          .eq("id", currentProject.id);

        if (error) throw error;
        lastSavedRef.current = payloadHash;
        setSaveStatus("saved");
        // Reset to idle after 3 seconds
        setTimeout(
          () => setSaveStatus((prev) => (prev === "saved" ? "idle" : prev)),
          3000,
        );
      } catch (err) {
        console.error("Auto-save failed:", err);
        setSaveStatus("error");
        v2Toast.error({
          title: "Failed to save changes",
          description: "Your edits couldn't be saved. Please try again.",
        });
      }
    },
    [],
  );

  const updateProject = (updates: Partial<EbookProject>) => {
    setProject((prev) => {
      const next = { ...prev, ...updates };

      // Debounced auto-save when project has a DB id
      if (next.id) {
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          persistToDatabase(next);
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
        title: current.title || "",
        chapters: current.chapters || [],
        table_of_contents: current.tableOfContents || [],
        book_cover_url: current.bookCoverUrl || null,
        status: current.status || "draft",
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
      try {
        // sendBeacon doesn't support custom headers, so fall back to fetch keepalive
        const headers = {
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${localStorage.getItem("sb-" + import.meta.env.VITE_SUPABASE_PROJECT_ID + "-auth-token")?.replace(/.*"access_token":"([^"]+)".*/, "$1") || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        };
        fetch(url, {
          method: "PATCH",
          headers,
          body: JSON.stringify(payload),
          keepalive: true,
        }).catch(() => {});
      } catch {
        // Best effort
      }
    };

    const handleBeforeUnload = () => flushSave();
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      // Also flush on component unmount (SPA navigation)
      flushSave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startNewProject = () => {
    // Reset state for a new project
    setProject({
      topic: "",
      authorName: "",
      targetAudience: "",
      tone: "conversational",
      language: "English",
      numChapters: 10,
      ctaEnabled: false,
    });
    setPhase("setup");

    v2Toast({
      title: "New project started",
      description: "You can now create a new eBook",
    });
  };

  if (isLoading) {
    return <V2LoadingState fullPage message="Loading..." />;
  }

  const steps = ["Setup", "Title", "Cover", "TOC", "Generate", "Preview", "Export"];
  const stepPhases: Phase[] = [
    "setup",
    "title",
    "cover",
    "toc",
    "generating",
    "preview",
    "export",
  ];
  const currentIndex = stepPhases.indexOf(phase);

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Header with New Project Button */}
        <V2PageHeader
          title={
            <span className="flex flex-wrap items-center gap-3">
              eBook Generator
              {project.id && saveStatus !== "idle" && (
                <span
                  aria-live="polite"
                  className={cn(
                    "flex items-center gap-1 rounded-full px-2 py-1 text-xs font-normal",
                    saveStatus === "saving" && "bg-muted text-muted-foreground",
                    saveStatus === "saved" && "bg-primary/10 text-primary",
                    saveStatus === "error" &&
                      "bg-destructive/10 text-destructive",
                  )}
                >
                  {saveStatus === "saving" && (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden />{" "}
                      Saving...
                    </>
                  )}
                  {saveStatus === "saved" && (
                    <>
                      <Check className="h-3 w-3" aria-hidden /> Saved
                    </>
                  )}
                  {saveStatus === "error" && (
                    <>
                      <AlertCircle className="h-3 w-3" aria-hidden /> Save failed
                    </>
                  )}
                </span>
              )}
            </span>
          }
          actions={
            <Button onClick={startNewProject} variant="outline" size="sm">
              <PlusCircle className="mr-2 h-4 w-4" aria-hidden />
              Start New Project
            </Button>
          }
        />

        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="mx-auto flex max-w-4xl items-center justify-between">
            {steps.map((step, index) => {
              const isActive = index === currentIndex;
              const isCompleted = index < currentIndex;

              return (
                <div key={step} className="flex flex-1 items-center">
                  <div
                    className={cn(
                      "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors",
                      isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : isCompleted
                          ? "border-primary bg-primary/20 text-primary"
                          : "border-muted bg-muted text-muted-foreground",
                    )}
                  >
                    {isCompleted ? "✓" : index + 1}
                  </div>
                  <span
                    className={cn(
                      "ml-2 text-sm font-medium",
                      isActive || isCompleted
                        ? "text-foreground"
                        : "text-muted-foreground",
                    )}
                  >
                    {step}
                  </span>
                  {index < 6 && (
                    <div
                      className={cn(
                        "mx-4 h-0.5 flex-1",
                        isCompleted ? "bg-primary" : "bg-muted",
                      )}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Phase Content */}
        <div className="mx-auto max-w-5xl">
          {phase === "setup" && (
            <>
              {!searchParams.get("project") && <V2RecentProjects />}
              <V2SetupForm
                project={project}
                onUpdate={updateProject}
                onNext={() => setPhase("title")}
                portalClass={portalClass}
              />
            </>
          )}

          {phase === "title" && (
            <V2TitleSelector
              project={project}
              onUpdate={updateProject}
              onNext={() => setPhase("cover")}
              onBack={() => setPhase("setup")}
            />
          )}

          {phase === "cover" && (
            <V2CoverGenerator
              project={project}
              onUpdate={updateProject}
              onNext={() => setPhase("toc")}
              onBack={() => setPhase("title")}
              portalClass={portalClass}
            />
          )}

          {phase === "toc" && (
            <V2TOCEditor
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                // Clear old chapters when starting fresh generation
                updateProject({ chapters: [] });
                setPhase("generating");
              }}
              onBack={() => setPhase("cover")}
            />
          )}

          {phase === "generating" && (
            <V2ChapterGenerator
              project={project}
              onUpdate={updateProject}
              onComplete={() => setPhase("preview")}
            />
          )}

          {phase === "preview" && (
            <V2BookPreview
              project={project}
              onUpdate={updateProject}
              onNext={() => setPhase("export")}
              onBack={() => setPhase("generating")}
              portalClass={portalClass}
            />
          )}

          {phase === "export" && (
            <V2ExportOptions
              project={project}
              onBack={() => setPhase("preview")}
              onUpdate={updateProject}
              portalClass={portalClass}
            />
          )}
        </div>
      </div>
    </main>
  );
}
