import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { supabase } from "@/integrations/supabase/client";
import { Pause, Play, RotateCcw } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/ChapterGenerator.tsx.
 * Streaming chapter-by-chapter generation preserved EXACTLY:
 *  - optional `search-knowledge-base` lookup when kbId set,
 *  - refreshSession before each chapter, direct fetch to
 *    `${VITE_SUPABASE_URL}/functions/v1/generate-chapter` with identical body,
 *  - SSE line parsing, 200-char min validation, per-chapter DB save to
 *    ebook_projects, final status "completed", MAX_RETRIES=3 exponential
 *    backoff, pause/resume, regenerate current, resume-from-existing.
 * useToast -> v2Toast only.
 */

interface V2ChapterGeneratorProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onComplete: () => void;
}

export const V2ChapterGenerator = ({
  project,
  onUpdate,
  onComplete,
}: V2ChapterGeneratorProps) => {
  // Resume from existing chapters if any (e.g., after page refresh)
  const existingChapters = (project.chapters || []) as Array<{
    chapterNumber: number;
    title: string;
    content: string;
  }>;
  const [currentChapter, setCurrentChapter] = useState(existingChapters.length);
  const [chapters, setChapters] = useState<
    Array<{ chapterNumber: number; title: string; content: string }>
  >(existingChapters);
  const [currentContent, setCurrentContent] = useState("");
  const [isPaused, setIsPaused] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const pausedRef = useRef(false);
  const hasStartedRef = useRef(false);
  const generatingChapterRef = useRef<number | null>(null);
  const MAX_RETRIES = 3;

  const totalChapters = project.tableOfContents?.length || 0;
  const progress = (currentChapter / totalChapters) * 100;

  const generateChapter = async (chapterIndex: number, retry = 0) => {
    if (pausedRef.current) return;

    // Prevent generating the same chapter multiple times
    if (generatingChapterRef.current === chapterIndex) {
      console.log(`Already generating chapter ${chapterIndex}, skipping`);
      return;
    }

    // Check if chapter already exists
    if (
      chapters.some(
        (ch) =>
          ch.chapterNumber ===
          project.tableOfContents![chapterIndex].chapterNumber,
      )
    ) {
      console.log(`Chapter ${chapterIndex} already exists, skipping`);
      setCurrentChapter(chapterIndex + 1);
      if (chapterIndex + 1 < totalChapters) {
        setTimeout(() => generateChapter(chapterIndex + 1), 100);
      }
      return;
    }

    const chapterInfo = project.tableOfContents![chapterIndex];
    generatingChapterRef.current = chapterIndex;
    setIsGenerating(true);
    setCurrentContent("");
    setRetryCount(retry);

    try {
      const previousSummary = chapters
        .slice(0, chapterIndex)
        .map((ch) => `Chapter ${ch.chapterNumber}: ${ch.title}`)
        .join("\n");

      // Fetch knowledge base content if KB is selected
      let knowledgeBaseContent = "";
      if (project.kbId) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "search-knowledge-base",
            {
              body: {
                query: `${project.topic} ${chapterInfo.title} ${chapterInfo.description}`,
                kbId: project.kbId,
                matchCount: 10,
              },
            },
          );

          if (!error && data?.results) {
            knowledgeBaseContent = data.results
              .map((r: any) => r.content)
              .join("\n\n");
          }
        } catch (error) {
          console.error("Error fetching KB content:", error);
        }
      }

      // Refresh session before each chapter to prevent JWT expiry during long generations
      await supabase.auth.refreshSession();
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const accessToken =
        session?.access_token || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-chapter`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            bookTitle: project.title,
            bookTopic: project.topic,
            targetAudience: project.targetAudience,
            tone: project.tone,
            language: project.language,
            chapterNumber: chapterInfo.chapterNumber,
            chapterTitle: chapterInfo.title,
            chapterDescription: chapterInfo.description,
            keyPoints: chapterInfo.keyPoints,
            previousChaptersSummary: previousSummary,
            ctaEnabled: project.ctaEnabled,
            ctaText: project.ctaText,
            ctaUrl: project.ctaUrl,
            totalChapters: totalChapters,
            knowledgeBaseContent: knowledgeBaseContent,
          }),
        },
      );

      if (!response.ok || !response.body) {
        throw new Error(`Failed to generate chapter (HTTP ${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let accumulatedContent = "";

      while (true) {
        if (pausedRef.current) break;

        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              accumulatedContent += content;
              setCurrentContent(accumulatedContent);
            }
          } catch {
            // Incomplete JSON, will be handled in next iteration
          }
        }
      }

      // Validate we got meaningful content (at least 200 chars for a chapter)
      if (
        !pausedRef.current &&
        accumulatedContent &&
        accumulatedContent.length >= 200
      ) {
        const newChapter = {
          chapterNumber: chapterInfo.chapterNumber,
          title: chapterInfo.title,
          content: accumulatedContent,
        };

        setChapters((prevChapters) => {
          // Prevent duplicates - check if chapter already exists
          const exists = prevChapters.some(
            (ch) => ch.chapterNumber === newChapter.chapterNumber,
          );
          if (exists) {
            console.log(
              `Chapter ${newChapter.chapterNumber} already in state, not adding again`,
            );
            return prevChapters;
          }
          const updatedChapters = [...prevChapters, newChapter];
          onUpdate({ chapters: updatedChapters });

          // Save to database immediately after each chapter
          if (project.id) {
            supabase
              .from("ebook_projects")
              .update({
                chapters: updatedChapters,
                updated_at: new Date().toISOString(),
              })
              .eq("id", project.id)
              .then(({ error }) => {
                if (error) {
                  console.error("Failed to save chapter to database:", error);
                  v2Toast.error({
                    title: "Warning",
                    description: `Chapter ${newChapter.chapterNumber} generated but not saved to database. Please don't close this page.`,
                  });
                } else {
                  console.log(
                    `Chapter ${newChapter.chapterNumber} saved to database`,
                  );
                }
              });
          }

          return updatedChapters;
        });
        setCurrentChapter(chapterIndex + 1);
        setCurrentContent("");
        setRetryCount(0);
        generatingChapterRef.current = null;

        // Continue to next chapter
        if (chapterIndex + 1 < totalChapters) {
          setTimeout(() => generateChapter(chapterIndex + 1), 1000);
        } else {
          // Final save to database before marking complete
          if (project.id) {
            const finalChapters = [...chapters, newChapter];
            await supabase
              .from("ebook_projects")
              .update({
                chapters: finalChapters,
                status: "completed",
                updated_at: new Date().toISOString(),
              })
              .eq("id", project.id);
          }

          v2Toast.success({
            title: "Book Complete!",
            description:
              "All chapters have been generated and saved successfully.",
          });
          onComplete();
        }
      } else if (!pausedRef.current) {
        // Got empty or too-short content — treat as failure and retry
        throw new Error(
          `Chapter generation returned insufficient content (${accumulatedContent.length} chars)`,
        );
      }
    } catch (error: any) {
      generatingChapterRef.current = null;

      if (retry < MAX_RETRIES) {
        const delayMs = Math.min(2000 * Math.pow(2, retry), 15000); // exponential backoff: 2s, 4s, 8s
        console.warn(
          `Chapter ${chapterIndex + 1} failed (attempt ${retry + 1}/${MAX_RETRIES}), retrying in ${delayMs / 1000}s:`,
          error.message,
        );
        v2Toast({
          title: `Retrying Chapter ${chapterIndex + 1}`,
          description: `Attempt ${retry + 2} of ${MAX_RETRIES + 1} in ${delayMs / 1000} seconds...`,
        });
        setTimeout(() => generateChapter(chapterIndex, retry + 1), delayMs);
      } else {
        const { getFriendlyErrorMessage } = await import(
          "@/utils/friendly-errors"
        );
        v2Toast.error({
          title: "Chapter Generation Failed",
          description: `${getFriendlyErrorMessage(error.message, "Chapter generation")} You can tap "Resume" to try again.`,
        });
        // Auto-pause so the user can resume when ready
        pausedRef.current = true;
        setIsPaused(true);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePauseResume = () => {
    pausedRef.current = !pausedRef.current;
    setIsPaused(pausedRef.current);

    if (!pausedRef.current && !isGenerating && currentChapter < totalChapters) {
      generateChapter(currentChapter);
    }
  };

  const handleRegenerateChapter = () => {
    if (currentChapter > 0) {
      const updatedChapters = chapters.slice(0, currentChapter - 1);
      setChapters(updatedChapters);
      setCurrentChapter(currentChapter - 1);
      setCurrentContent("");
      generateChapter(currentChapter - 1);
    }
  };

  useEffect(() => {
    // Start generation once — resume from where we left off
    if (!hasStartedRef.current && currentChapter < totalChapters) {
      hasStartedRef.current = true;
      if (existingChapters.length > 0) {
        v2Toast({
          title: "Resuming Generation",
          description: `Found ${existingChapters.length} existing chapters. Continuing from chapter ${existingChapters.length + 1}.`,
        });
      }
      generateChapter(currentChapter);
    } else if (
      !hasStartedRef.current &&
      currentChapter >= totalChapters &&
      totalChapters > 0
    ) {
      // All chapters already exist
      hasStartedRef.current = true;
      v2Toast.success({
        title: "Book Complete!",
        description: "All chapters have already been generated.",
      });
      onComplete();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Generating Your Book</CardTitle>
        <CardDescription>
          Chapter {currentChapter + 1} of {totalChapters} •{" "}
          {Math.round(progress)}% complete
          {retryCount > 0 && ` • Retry ${retryCount}/${MAX_RETRIES}`}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Progress value={progress} />
          <div className="flex gap-2">
            <Button
              onClick={handlePauseResume}
              variant="outline"
              size="sm"
              className="gap-2"
            >
              {isPaused ? (
                <Play className="h-4 w-4" aria-hidden />
              ) : (
                <Pause className="h-4 w-4" aria-hidden />
              )}
              {isPaused ? "Resume" : "Pause"}
            </Button>
            {currentChapter > 0 && (
              <Button
                onClick={handleRegenerateChapter}
                variant="outline"
                size="sm"
                className="gap-2"
                disabled={isGenerating}
              >
                <RotateCcw className="h-4 w-4" aria-hidden />
                Regenerate Current
              </Button>
            )}
          </div>
        </div>

        {project.tableOfContents && (
          <div className="space-y-4">
            <h3 className="font-semibold">
              Current: Chapter{" "}
              {project.tableOfContents[currentChapter]?.chapterNumber} -{" "}
              {project.tableOfContents[currentChapter]?.title}
            </h3>

            {currentContent && (
              <Card>
                <CardContent className="p-4">
                  <ScrollArea className="h-96">
                    <div className="font-serif text-base leading-relaxed">
                      {currentContent.split("\n\n").map(
                        (paragraph, idx) =>
                          paragraph.trim() && (
                            <p key={idx} className="mb-4 text-justify">
                              {paragraph}
                            </p>
                          ),
                      )}
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            )}

            <div className="space-y-2">
              <h4 className="text-sm font-medium text-muted-foreground">
                Completed Chapters:
              </h4>
              <div className="space-y-1">
                {chapters.map((chapter) => (
                  <div
                    key={chapter.chapterNumber}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span className="text-primary">✓</span>
                    <span>
                      Chapter {chapter.chapterNumber}: {chapter.title}
                    </span>
                    <span className="text-muted-foreground">
                      ({chapter.content.split(" ").length} words)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
