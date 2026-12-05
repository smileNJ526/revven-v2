import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";

import { supabase } from "@/integrations/supabase/client";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2LoadingState } from "@/components/v2/states/V2States";
import { cn } from "@/lib/utils";
import { V2SetupForm } from "@/components/v2/coloringbook/V2SetupForm";
import { V2CoverGenerator } from "@/components/v2/coloringbook/V2CoverGenerator";
import { V2PageGenerator } from "@/components/v2/coloringbook/V2PageGenerator";
import { V2BookPreview } from "@/components/v2/coloringbook/V2BookPreview";
import { V2ExportOptions } from "@/components/v2/coloringbook/V2ExportOptions";
import type {
  ColoringBookProject,
  ColoringBookPhase as Phase,
} from "@/components/v2/coloringbook/types";

/**
 * v2 port of src/pages/ColoringBookGenerator.tsx
 * (Tools > "Cora's Coloring Book Creator"; v1 route "/coloring-book-generator",
 * v2 route "/v2/coloring-book-generator").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fns/tables/payloads
 * reused verbatim):
 *  - 5-phase machine ("setup" -> "cover" -> "generating" -> "preview" ->
 *    "export") with the same progress indicator.
 *  - ?project= URL param loads a coloring_book_projects row, maps fields, sets
 *    phase "preview" if pages exist else "setup".
 *  - Project row created on first title update (insert), then DB auto-save on
 *    every project/phase change (update) with identical payloads.
 *  - Cover: `generate-book-cover`; pages: `generate-coloring-page` /
 *    `image-to-coloring-page`; export: direct fetch to
 *    `export-coloring-book-pdf-v2`; save: `coloring_book_projects` insert/update.
 *
 * Restyle only: wrapped in V2Layout; useToast -> v2Toast; portal Selects and
 * Dialogs re-themed via useV2Shell portalClass. Delete keeps v1 behavior
 * exactly (no confirmation). v1 files untouched.
 */

export default function V2ColoringBookGenerator() {
  return (
    <V2Layout>
      <V2ColoringBookGeneratorContent />
    </V2Layout>
  );
}

function V2ColoringBookGeneratorContent() {
  const [searchParams] = useSearchParams();
  const { isDark } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [phase, setPhase] = useState<Phase>("setup");
  const [isLoading, setIsLoading] = useState(true);
  const [project, setProject] = useState<ColoringBookProject>({
    title: "",
    authorName: "",
    theme: "animals",
    numPages: 15,
    size: "8.5x11",
    generationMode: "automatic",
  });

  useEffect(() => {
    const loadProject = async () => {
      const projectId = searchParams.get("project");

      if (projectId) {
        try {
          const { data, error } = await supabase
            .from("coloring_book_projects")
            .select("*")
            .eq("id", projectId)
            .single();

          if (error) throw error;

          if (data) {
            const loadedProject: ColoringBookProject = {
              id: data.id,
              title: data.title,
              authorName: data.author_name,
              theme: data.theme,
              numPages: data.num_pages,
              size: data.size || "8.5x11",
              generationMode:
                ((data as any).generation_mode as
                  | "automatic"
                  | "page-by-page") || "automatic",
              loraUrl: (data as any).lora_url || undefined,
              loraTriggerPhrase: (data as any).lora_trigger_phrase || undefined,
              bookCoverUrl: data.book_cover_url || undefined,
              pages: data.pages
                ? JSON.parse(JSON.stringify(data.pages))
                : undefined,
              status: data.status,
            };

            setProject(loadedProject);

            if (loadedProject.pages && loadedProject.pages.length > 0) {
              setPhase("preview");
            } else {
              setPhase("setup");
            }
          }
        } catch (error) {
          console.error("Error loading project:", error);
          v2Toast.error({
            title: "Error loading project",
            description: "Could not load the coloring book project",
          });
        }
      }

      setIsLoading(false);
    };

    loadProject();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Save to database instead of localStorage to avoid quota issues
  useEffect(() => {
    const saveProject = async () => {
      if (!project.id) return;

      try {
        await supabase
          .from("coloring_book_projects")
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
          .eq("id", project.id);
      } catch (error) {
        console.error("Error saving project:", error);
      }
    };

    if (project.id) {
      saveProject();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project, phase]);

  const updateProject = async (updates: Partial<ColoringBookProject>) => {
    setProject((prev) => ({ ...prev, ...updates }));

    // Create project in database if it doesn't exist yet
    if (!project.id && updates.title) {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) return;

        const { data, error } = await supabase
          .from("coloring_book_projects")
          .insert({
            user_id: user.id,
            title: updates.title || project.title,
            author_name: updates.authorName || project.authorName,
            theme: updates.theme || project.theme,
            num_pages: updates.numPages || project.numPages,
            generation_mode: updates.generationMode || project.generationMode,
            status: "draft",
          })
          .select()
          .single();

        if (error) throw error;
        if (data) {
          setProject((prev) => ({ ...prev, id: data.id }));
        }
      } catch (error) {
        console.error("Error creating project:", error);
      }
    }
  };

  if (isLoading) {
    return <V2LoadingState fullPage message="Loading..." />;
  }

  const steps = ["Setup", "Cover", "Generate", "Preview", "Export"];
  const stepPhases: Phase[] = [
    "setup",
    "cover",
    "generating",
    "preview",
    "export",
  ];
  const currentIndex = stepPhases.indexOf(phase);

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        {/* Progress Indicator */}
        <div className="mb-8">
          <div className="mx-auto flex max-w-3xl items-center justify-between">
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
                  {index < 4 && (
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
            <V2SetupForm
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                setPhase("cover");
              }}
              portalClass={portalClass}
            />
          )}

          {phase === "cover" && (
            <V2CoverGenerator
              project={project}
              onUpdate={updateProject}
              onNext={() => {
                updateProject({ pages: [] });
                setPhase("generating");
              }}
              onBack={() => setPhase("setup")}
              portalClass={portalClass}
            />
          )}

          {phase === "generating" && (
            <V2PageGenerator
              project={project}
              onUpdate={updateProject}
              onComplete={() => setPhase("preview")}
              portalClass={portalClass}
            />
          )}

          {phase === "preview" && (
            <V2BookPreview
              project={project}
              onUpdate={updateProject}
              onNext={() => setPhase("export")}
              onBack={() => setPhase("cover")}
              portalClass={portalClass}
            />
          )}

          {phase === "export" && (
            <V2ExportOptions
              project={project}
              onBack={() => setPhase("preview")}
            />
          )}
        </div>
      </div>
    </main>
  );
}
