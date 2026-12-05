import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Loader2, Download, BookOpen } from "lucide-react";
import { downloadImage } from "@/lib/image-utils";

export default function BookCoverGenerator() {
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [genre, setGenre] = useState("");
  const [style, setStyle] = useState("");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!title.trim()) {
      toast.error("Please enter a book title");
      return;
    }

    setIsGenerating(true);
    setGeneratedImage(null);

    try {
      const { data, error } = await supabase.functions.invoke("generate-book-cover", {
        body: {
          title: title.trim(),
          author: author.trim(),
          genre: genre || "General Fiction",
          style: style || "Modern and Professional",
          additionalDetails: additionalDetails.trim()
        }
      });

      if (error) {
        console.error("Edge function error:", error);
        throw error;
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.imageUrl) {
        setGeneratedImage(data.imageUrl);
        toast.success("Book cover generated successfully!");
      } else {
        throw new Error("No image was generated");
      }
    } catch (error: any) {
      console.error("Error generating book cover:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast.error(getFriendlyErrorMessage(error.message, "Book cover generation"));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (format: 'png' | 'jpg') => {
    if (!generatedImage) return;

    try {
      const filename = `${title.replace(/[^a-z0-9]/gi, "_")}_cover`;
      await downloadImage(generatedImage, filename, format);
      toast.success(`Cover downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      toast.error("Failed to download cover");
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <BookOpen className="h-10 w-10 text-primary" />
            <h1 className="text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">Book Cover Generator</h1>
          </div>
          <p className="text-muted-foreground">
            Create professional, high-quality book covers for your ebooks with AI
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Input Form */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Book Details</CardTitle>
              <CardDescription>
                Fill in the details about your book to generate a custom cover
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">Book Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Enter your book title"
                  className="input-glow"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="author">Author Name</Label>
                <Input
                  id="author"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Your name or pen name"
                  className="input-glow"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="genre">Genre</Label>
                <Select value={genre} onValueChange={setGenre}>
                  <SelectTrigger id="genre">
                    <SelectValue placeholder="Select a genre" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fiction">Fiction</SelectItem>
                    <SelectItem value="Non-Fiction">Non-Fiction</SelectItem>
                    <SelectItem value="Mystery">Mystery</SelectItem>
                    <SelectItem value="Romance">Romance</SelectItem>
                    <SelectItem value="Science Fiction">Science Fiction</SelectItem>
                    <SelectItem value="Fantasy">Fantasy</SelectItem>
                    <SelectItem value="Thriller">Thriller</SelectItem>
                    <SelectItem value="Horror">Horror</SelectItem>
                    <SelectItem value="Biography">Biography</SelectItem>
                    <SelectItem value="Self-Help">Self-Help</SelectItem>
                    <SelectItem value="Business">Business</SelectItem>
                    <SelectItem value="Children's">Children's</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="style">Cover Style</Label>
                <Select value={style} onValueChange={setStyle}>
                  <SelectTrigger id="style">
                    <SelectValue placeholder="Select a style" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Modern and Professional">Modern & Professional</SelectItem>
                    <SelectItem value="Classic and Elegant">Classic & Elegant</SelectItem>
                    <SelectItem value="Bold and Dramatic">Bold & Dramatic</SelectItem>
                    <SelectItem value="Minimalist">Minimalist</SelectItem>
                    <SelectItem value="Artistic and Abstract">Artistic & Abstract</SelectItem>
                    <SelectItem value="Photographic">Photographic</SelectItem>
                    <SelectItem value="Illustrated">Illustrated</SelectItem>
                    <SelectItem value="Vintage">Vintage</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="details">Additional Details (Optional)</Label>
                <Textarea
                  id="details"
                  value={additionalDetails}
                  onChange={(e) => setAdditionalDetails(e.target.value)}
                  placeholder="Describe specific elements, colors, mood, or imagery you want on the cover..."
                  rows={4}
                  className="input-glow"
                />
              </div>

              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !title.trim()}
                className="w-full btn-glow"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating Cover...
                  </>
                ) : (
                  "Generate Book Cover"
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Preview Area */}
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>
                Your generated book cover will appear here
              </CardDescription>
            </CardHeader>
            <CardContent>
              {generatedImage ? (
                <div className="space-y-4">
                  <div className="relative rounded-sm overflow-hidden bg-muted/20">
                    <img
                      src={generatedImage}
                      alt={`Book cover for ${title}`}
                      className="w-full h-auto"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button onClick={() => handleDownload('png')} variant="outline" className="flex-1 gap-2">
                      <Download className="h-4 w-4" />
                      PNG
                    </Button>
                    <Button onClick={() => handleDownload('jpg')} variant="outline" className="flex-1 gap-2">
                      <Download className="h-4 w-4" />
                      JPG
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-96 border-2 border-dashed border-muted-foreground/20 rounded-sm">
                  <div className="text-center space-y-2">
                    <BookOpen className="h-16 w-16 mx-auto text-muted-foreground/50" />
                    <p className="text-muted-foreground">
                      {isGenerating
                        ? "Generating your book cover..."
                        : "Fill in the details and click Generate"}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Tips Section */}
        <Card className="glass-card mt-8">
          <CardHeader>
            <CardTitle>Tips for Great Book Covers</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="font-semibold mb-2">Title & Typography</h3>
                <p className="text-sm text-muted-foreground">
                  Keep titles short and impactful. The font should be readable even in thumbnail size.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-2">Genre Appropriate</h3>
                <p className="text-sm text-muted-foreground">
                  Choose imagery and colors that match your genre to attract the right readers.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-2">Stand Out</h3>
                <p className="text-sm text-muted-foreground">
                  Your cover needs to catch attention among thousands of other books online.
                </p>
              </div>
              <div>
                <h3 className="font-semibold mb-2">Professional Quality</h3>
                <p className="text-sm text-muted-foreground">
                  High-resolution, well-composed covers signal quality to potential readers.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
