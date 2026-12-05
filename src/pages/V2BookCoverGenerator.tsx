import { useState } from "react";
import { BookOpen } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { downloadImage } from "@/lib/image-utils";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import V2PageHeader from "@/components/v2/V2PageHeader";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { cn } from "@/lib/utils";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { V2BookCoverForm } from "@/components/v2/bookcover/V2BookCoverForm";
import { V2BookCoverPreview } from "@/components/v2/bookcover/V2BookCoverPreview";

/**
 * v2 port of src/pages/BookCoverGenerator.tsx
 * (Tools > "Book Cover Generator"; v1 route "/book-cover-generator",
 * v2 route "/v2/book-cover-generator").
 *
 * Strict behavior parity (backend OUT OF SCOPE — edge fn/payload reused
 * verbatim):
 *  - Single form (title/author/genre/style/additionalDetails). Required title
 *    validation gates generation.
 *  - Generation: supabase.functions.invoke("generate-book-cover") with the
 *    identical payload (title/author trimmed, genre defaulting to
 *    "General Fiction", style defaulting to "Modern and Professional",
 *    trimmed additionalDetails). Reads data.imageUrl.
 *  - Download: downloadImage() as PNG or JPG, same filename slug.
 *  - No persistence, no history, no ?project= param in v1 — none added here.
 *
 * Restyle only: wrapped in V2Layout; sonner toast -> v2Toast; Select portals
 * re-themed via useV2Shell portalClass; error copy routed through
 * getFriendlyErrorMessage exactly as v1. v1 files untouched.
 */

export default function V2BookCoverGenerator() {
  return (
    <V2Layout>
      <V2BookCoverGeneratorContent />
    </V2Layout>
  );
}

function V2BookCoverGeneratorContent() {
  const { isDark } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("");
  const [style, setStyle] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!title.trim()) {
      v2Toast.error({ title: "Please enter a book title" });
      return;
    }

    setIsGenerating(true);
    setGeneratedImage(null);

    try {
      const { data, error } = await supabase.functions.invoke(
        "generate-book-cover",
        {
          body: {
            title: title.trim(),
            author: author.trim(),
            genre: genre || "General Fiction",
            style: style || "Modern and Professional",
            additionalDetails: additionalDetails.trim(),
          },
        },
      );

      if (error) {
        console.error("Edge function error:", error);
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.imageUrl) {
        setGeneratedImage(data.imageUrl);
        v2Toast.success({ title: "Book cover generated successfully!" });
      } else {
        throw new Error("No image was generated");
      }
    } catch (error: any) {
      console.error("Error generating book cover:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: getFriendlyErrorMessage(error.message, "Book cover generation"),
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (format: "png" | "jpg") => {
    if (!generatedImage) return;

    try {
      const filename = `${title.replace(/[^a-z0-9]/gi, "_")}_cover`;
      await downloadImage(generatedImage, filename, format);
      v2Toast.success({ title: `Cover downloaded as ${format.toUpperCase()}!` });
    } catch (error) {
      v2Toast.error({ title: "Failed to download cover" });
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <V2PageHeader
          title={
            <span className="flex items-center gap-3">
              <BookOpen className="h-8 w-8 text-primary" aria-hidden />
              Book Cover Generator
            </span>
          }
          description="Create professional, high-quality book covers for your ebooks with AI"
        />

        <div className="grid gap-8 lg:grid-cols-2">
          <V2BookCoverForm
            title={title}
            author={author}
            genre={genre}
            style={style}
            additionalDetails={additionalDetails}
            isGenerating={isGenerating}
            onTitleChange={setTitle}
            onAuthorChange={setAuthor}
            onGenreChange={setGenre}
            onStyleChange={setStyle}
            onAdditionalDetailsChange={setAdditionalDetails}
            onGenerate={handleGenerate}
            portalClass={portalClass}
          />

          <V2BookCoverPreview
            generatedImage={generatedImage}
            isGenerating={isGenerating}
            title={title}
            onDownload={handleDownload}
          />
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle>Tips for Great Book Covers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-2 font-semibold">Title &amp; Typography</h3>
                <p className="text-sm text-muted-foreground">
                  Keep titles short and impactful. The font should be readable
                  even in thumbnail size.
                </p>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Genre Appropriate</h3>
                <p className="text-sm text-muted-foreground">
                  Choose imagery and colors that match your genre to attract the
                  right readers.
                </p>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Stand Out</h3>
                <p className="text-sm text-muted-foreground">
                  Your cover needs to catch attention among thousands of other
                  books online.
                </p>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Professional Quality</h3>
                <p className="text-sm text-muted-foreground">
                  High-resolution, well-composed covers signal quality to
                  potential readers.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
