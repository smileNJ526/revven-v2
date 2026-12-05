import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { supabase } from "@/integrations/supabase/client";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { EbookProject } from "./types";

/**
 * v2 port of src/components/ebook/TitleSelector.tsx.
 * Same edge fn invokes: `generate-ebook-title` (topic/targetAudience/tone/
 * language) and `generate-book-cover` (title/author/genre/style). Auto-generates
 * titles on first render. useToast -> v2Toast. Selection ring uses semantic
 * tokens.
 */

interface V2TitleSelectorProps {
  project: EbookProject;
  onUpdate: (updates: Partial<EbookProject>) => void;
  onNext: () => void;
  onBack: () => void;
}

interface TitleOption {
  title: string;
  rationale: string;
}

export const V2TitleSelector = ({
  project,
  onUpdate,
  onNext,
  onBack,
}: V2TitleSelectorProps) => {
  const [loading, setLoading] = useState(false);
  const [titles, setTitles] = useState<TitleOption[]>([]);
  const [selectedTitle, setSelectedTitle] = useState<string>(
    project.title || "",
  );
  const [customMode, setCustomMode] = useState(false);
  const [generatingCover, setGeneratingCover] = useState(false);
  const [bookCoverUrl, setBookCoverUrl] = useState<string>(
    project.bookCoverUrl || "",
  );

  const generateTitles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-ebook-title",
        {
          body: {
            topic: project.topic,
            targetAudience: project.targetAudience,
            tone: project.tone,
            language: project.language,
          },
        },
      );

      if (error) throw error;
      setTitles(data.titles);
    } catch (error: any) {
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      v2Toast.error({
        title: "Error",
        description: getFriendlyErrorMessage(error.message, "Title generation"),
      });
    } finally {
      setLoading(false);
    }
  };

  const generateBookCover = async (title: string) => {
    setGeneratingCover(true);
    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-book-cover",
        {
          body: {
            title,
            author: project.authorName,
            genre: project.topic,
            style: "Modern and Professional",
          },
        },
      );

      if (error) throw error;

      if (data.imageUrl) {
        setBookCoverUrl(data.imageUrl);
        onUpdate({ bookCoverUrl: data.imageUrl });
        v2Toast.success({
          title: "Book cover generated!",
          description: "Your ebook now has a professional cover design",
        });
      }
    } catch (error: any) {
      console.error("Book cover generation error:", error);
      v2Toast.error({
        title: "Cover generation failed",
        description:
          error.message || "Could not generate book cover, but you can continue",
      });
    } finally {
      setGeneratingCover(false);
    }
  };

  const handleNext = async () => {
    if (!selectedTitle) {
      v2Toast.error({
        title: "Select a title",
        description: "Please select or enter a title to continue",
      });
      return;
    }

    onUpdate({ title: selectedTitle });
    onNext();
  };

  if (!titles.length && !loading) {
    generateTitles();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Choose Your Book Title</CardTitle>
        <CardDescription>
          Select from AI-generated options or create your own
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="space-y-2">
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-16 w-full" />
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {titles.map((option, index) => (
                <Card
                  key={index}
                  className={cn(
                    "cursor-pointer transition-all",
                    selectedTitle === option.title
                      ? "border-primary ring-2 ring-primary"
                      : "hover:border-primary/50",
                  )}
                  onClick={() => {
                    setSelectedTitle(option.title);
                    setCustomMode(false);
                  }}
                >
                  <CardContent className="p-4">
                    <h3 className="mb-2 text-lg font-semibold">{option.title}</h3>
                    <p className="text-sm text-muted-foreground">
                      {option.rationale}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={generateTitles}
                disabled={loading}
                className="gap-2"
              >
                <RefreshCw className="h-4 w-4" aria-hidden />
                Regenerate Titles
              </Button>
              <Button variant="outline" onClick={() => setCustomMode(!customMode)}>
                {customMode ? "Choose from options" : "Enter custom title"}
              </Button>
            </div>

            {customMode && (
              <div className="space-y-2">
                <Label htmlFor="customTitle">Custom Title</Label>
                <Input
                  id="customTitle"
                  placeholder="Enter your book title"
                  value={selectedTitle}
                  onChange={(e) => setSelectedTitle(e.target.value)}
                />
              </div>
            )}

            {bookCoverUrl && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Generated Book Cover</CardTitle>
                </CardHeader>
                <CardContent>
                  <img
                    src={bookCoverUrl}
                    alt="Book Cover"
                    className="mx-auto h-auto w-64 rounded-sm shadow-lg"
                  />
                </CardContent>
              </Card>
            )}
          </>
        )}

        <div className="flex gap-2">
          <Button variant="outline" onClick={onBack}>
            Back
          </Button>
          <Button
            onClick={handleNext}
            disabled={!selectedTitle || loading || generatingCover}
            className="flex-1"
          >
            {generatingCover ? "Generating Cover..." : "Continue to Table of Contents"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
