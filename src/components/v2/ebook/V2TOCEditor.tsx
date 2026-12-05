import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { supabase } from "@/integrations/supabase/client";
import { RefreshCw, Edit, Check, X } from "lucide-react";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/TOCEditor.tsx.
 * Same `generate-table-of-contents` invoke payload (title/topic/targetAudience/
 * tone/numChapters/language), auto-generates on mount, inline chapter/keyPoint
 * editing, and the same ebook_projects insert/update on "Start Generating Book"
 * (status "generating"). useToast -> v2Toast.
 */

interface V2TOCEditorProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  onBack: () => void;
}

export const V2TOCEditor = ({
  project,
  onUpdate,
  onNext,
  onBack,
}: V2TOCEditorProps) => {
  const [loading, setLoading] = useState(false);
  const [editingChapter, setEditingChapter] = useState<number | null>(null);
  const [toc, setToc] = useState<any[]>([]);

  const generateTOC = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-table-of-contents",
        {
          body: {
            title: project.title,
            topic: project.topic,
            targetAudience: project.targetAudience,
            tone: project.tone,
            numChapters: project.numChapters,
            language: project.language,
          },
        },
      );

      if (error) throw error;
      setToc(data.tableOfContents);
    } catch (error: any) {
      v2Toast.error({
        title: "Error",
        description: error.message || "Failed to generate table of contents",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    onUpdate({ tableOfContents: toc });

    // Save project to database before starting chapter generation
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData.user) throw new Error("Not authenticated");

      if (!project.id) {
        // Create project in database if it doesn't exist yet
        const { data: newProject, error: insertError } = await supabase
          .from("ebook_projects")
          .insert({
            user_id: userData.user.id,
            title: project.title!,
            author_name: project.authorName,
            topic: project.topic,
            target_audience: project.targetAudience,
            tone: project.tone,
            cta_enabled: project.ctaEnabled,
            cta_text: project.ctaText,
            cta_url: project.ctaUrl,
            table_of_contents: toc,
            book_cover_url: project.bookCoverUrl,
            status: "generating",
          })
          .select()
          .single();

        if (insertError) throw insertError;
        onUpdate({ id: newProject.id });
      } else {
        // Update existing project with TOC
        const { error: updateError } = await supabase
          .from("ebook_projects")
          .update({
            table_of_contents: toc,
            status: "generating",
            updated_at: new Date().toISOString(),
          })
          .eq("id", project.id);

        if (updateError) throw updateError;
      }

      onNext();
    } catch (error: any) {
      v2Toast.error({
        title: "Error",
        description: error.message || "Failed to save project",
      });
    }
  };

  const updateChapter = (index: number, field: string, value: any) => {
    const updated = [...toc];
    updated[index] = { ...updated[index], [field]: value };
    setToc(updated);
  };

  // Always generate TOC on mount to ensure it matches current project inputs
  useEffect(() => {
    generateTOC();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Table of Contents</CardTitle>
        <CardDescription>
          Review and edit your book structure. Click any chapter to edit it.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <div className="space-y-4">
            {Array.from({ length: project.numChapters }).map((_, i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {toc.map((chapter, index) => (
                <Card key={index} className="relative">
                  <CardContent className="p-4">
                    {editingChapter === index ? (
                      <div className="space-y-3">
                        <div>
                          <label className="mb-1 block text-sm font-medium">
                            Chapter Title
                          </label>
                          <Input
                            value={chapter.title}
                            onChange={(e) =>
                              updateChapter(index, "title", e.target.value)
                            }
                            className="font-semibold"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-sm font-medium">
                            Introduction
                          </label>
                          <Textarea
                            value={chapter.description}
                            onChange={(e) =>
                              updateChapter(index, "description", e.target.value)
                            }
                            rows={3}
                          />
                        </div>
                        <div>
                          <label className="mb-2 block text-sm font-medium">
                            Key Points
                          </label>
                          <div className="space-y-2">
                            {chapter.keyPoints?.map(
                              (point: string, pointIndex: number) => (
                                <div key={pointIndex} className="flex gap-2">
                                  <Input
                                    value={point}
                                    onChange={(e) => {
                                      const updated = [...toc];
                                      const updatedPoints = [
                                        ...updated[index].keyPoints,
                                      ];
                                      updatedPoints[pointIndex] = e.target.value;
                                      updated[index] = {
                                        ...updated[index],
                                        keyPoints: updatedPoints,
                                      };
                                      setToc(updated);
                                    }}
                                    placeholder="Key point"
                                  />
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      const updated = [...toc];
                                      const updatedPoints = updated[
                                        index
                                      ].keyPoints.filter(
                                        (_: any, i: number) => i !== pointIndex,
                                      );
                                      updated[index] = {
                                        ...updated[index],
                                        keyPoints: updatedPoints,
                                      };
                                      setToc(updated);
                                    }}
                                    aria-label="Remove key point"
                                  >
                                    <X className="h-3 w-3" aria-hidden />
                                  </Button>
                                </div>
                              ),
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const updated = [...toc];
                                const updatedPoints = [
                                  ...(updated[index].keyPoints || []),
                                  "",
                                ];
                                updated[index] = {
                                  ...updated[index],
                                  keyPoints: updatedPoints,
                                };
                                setToc(updated);
                              }}
                              className="w-full"
                            >
                              + Add Key Point
                            </Button>
                          </div>
                        </div>
                        <div className="flex gap-2 pt-2">
                          <Button
                            size="sm"
                            onClick={() => setEditingChapter(null)}
                            className="gap-1"
                          >
                            <Check className="h-3 w-3" aria-hidden />
                            Done
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditingChapter(null)}
                            className="gap-1"
                          >
                            <X className="h-3 w-3" aria-hidden />
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="mb-2 flex items-start justify-between">
                          <h3 className="text-lg font-semibold">
                            Chapter {chapter.chapterNumber}: {chapter.title}
                          </h3>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingChapter(index)}
                            className="gap-1"
                          >
                            <Edit className="h-3 w-3" aria-hidden />
                            Edit
                          </Button>
                        </div>
                        <p className="mb-3 text-sm text-muted-foreground">
                          {chapter.description}
                        </p>
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-muted-foreground">
                            Key Points:
                          </p>
                          <ul className="space-y-1 text-sm">
                            {chapter.keyPoints.map((point: string, i: number) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="mt-1 text-primary">•</span>
                                <span>{point}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>

            <Button
              variant="outline"
              onClick={generateTOC}
              disabled={loading}
              className="gap-2"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
              Regenerate Table of Contents
            </Button>
          </>
        )}

        <div className="flex gap-2">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
          <Button
            onClick={handleNext}
            disabled={!toc.length || loading}
            className="flex-1"
          >
            Start Generating Book
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
