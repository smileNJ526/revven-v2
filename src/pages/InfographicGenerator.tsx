import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { downloadImage } from "@/lib/image-utils";
import { Loader2, Download, RefreshCw } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ContentPolicyModal } from "@/components/ContentPolicyModal";
import { extractContentPolicyError, isContentPolicyError } from "@/utils/contentPolicyError";

// Style templates organized by category
const STYLE_TEMPLATES = {
  classic: [
    { id: "whiteboard", name: "Whiteboard", description: "Hand-drawn marker sketches", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/whiteboard.png` },
    { id: "chalkboard", name: "Chalkboard", description: "Chalk on green board", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/chalkboard.png` },
    { id: "stickyNotes", name: "Sticky Notes", description: "Colorful notes on corkboard", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/stickyNotes.png` },
    { id: "notebook", name: "Notebook Paper", description: "College ruled paper", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/notebook.png` },
    { id: "lockerRoom", name: "Locker Room", description: "Sports whiteboard", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/lockerRoom.png` },
  ],
  tech: [
    { id: "blueprint", name: "Blueprint", description: "Technical drawing style", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/blueprint.png` },
    { id: "neonCyberpunk", name: "Neon Cyberpunk", description: "Glowing futuristic tech", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/neonCyberpunk.png` },
    { id: "isometric3D", name: "Isometric 3D", description: "Modern tech startup", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/isometric3D.png` },
    { id: "minimalist", name: "Minimalist", description: "Ultra-clean design", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/minimalist.png` },
    { id: "subwayMap", name: "Subway Map", description: "Transit wayfinding", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/subwayMap.png` },
    { id: "spaceMission", name: "Space Mission", description: "NASA mission control", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/spaceMission.png` },
  ],
  retro: [
    { id: "retroPoster", name: "Retro Poster", description: "Mid-century advertising", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/retroPoster.png` },
    { id: "newspaper", name: "Newspaper", description: "Vintage editorial", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/newspaper.png` },
    { id: "vintagePostcard", name: "Vintage Postcard", description: "Travel postcard", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/vintagePostcard.png` },
    { id: "dinerMenu", name: "Diner Menu", description: "1950s American diner", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/dinerMenu.png` },
    { id: "neonDinerSign", name: "Neon Diner Sign", description: "Roadside neon", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/neonDinerSign.png` },
    { id: "recipeCard", name: "Recipe Card", description: "Vintage kitchen card", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/recipeCard.png` },
  ],
  artistic: [
    { id: "comicBook", name: "Comic Book", description: "Pop art style", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/comicBook.png` },
    { id: "polaroidWall", name: "Polaroid Wall", description: "Pinned photos", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/polaroidWall.png` },
    { id: "tornPaperCollage", name: "Torn Paper Collage", description: "Mixed media art", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/tornPaperCollage.png` },
    { id: "blacklightPoster", name: "Blacklight Poster", description: "Psychedelic 70s", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/blacklightPoster.png` },
    { id: "stainedGlass", name: "Stained Glass", description: "Medieval cathedral", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/stainedGlass.png` },
    { id: "jungleExplorer", name: "Jungle Explorer", description: "Field journal", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/jungleExplorer.png` },
  ],
  themed: [
    { id: "videoGameUI", name: "Video Game UI", description: "Retro 8-bit arcade", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/videoGameUI.png` },
    { id: "labReport", name: "Lab Report", description: "Scientific research", thumbnail: `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/style-thumbnails/labReport.png` },
  ],
};

const SIZE_PRESETS = [
  { id: "square", name: "Square (1:1)", description: "Instagram feed, Facebook" },
  { id: "portrait", name: "Portrait (9:16)", description: "Stories, TikTok, Pinterest" },
  { id: "landscape", name: "Landscape (16:9)", description: "YouTube, LinkedIn, Twitter" },
  { id: "instagram", name: "Instagram Portrait (4:5)", description: "Instagram feed (vertical)" },
  { id: "printable", name: "Printable (3:2)", description: "PDF downloads, lead magnets" },
];

interface ProcessedContent {
  headline: string;
  contentType: string;
  points: string[];
}

export default function InfographicGenerator() {
  const [content, setContent] = useState("");
  const [processedContent, setProcessedContent] = useState<ProcessedContent | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [selectedSize, setSelectedSize] = useState("square");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [isGeneratingThumbnails, setIsGeneratingThumbnails] = useState(false);
  const { toast } = useToast();
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);

  const handleGenerate = async () => {
    if (!content.trim()) {
      toast({
        title: "Content Required",
        description: "Please paste some content to extract key points from.",
        variant: "destructive",
      });
      return;
    }

    if (!selectedStyle) {
      toast({
        title: "Style Required",
        description: "Please select a visual style for your infographic.",
        variant: "destructive",
      });
      return;
    }

    try {
      // Step 1: Extract content
      setIsProcessing(true);
      const { data: extracted, error: extractError } = await supabase.functions.invoke(
        'generate-infographic-content',
        {
          body: { content }
        }
      );

      if (extractError) throw extractError;
      if (!extracted) throw new Error("Failed to extract content");

      setProcessedContent(extracted);
      
      // Step 2: Generate image
      setIsProcessing(false);
      setIsGenerating(true);

      const { data: generated, error: generateError } = await supabase.functions.invoke(
        'generate-infographic',
        {
          body: {
            processedContent: extracted,
            styleId: selectedStyle,
            sizeId: selectedSize
          }
        }
      );

      if (generateError) {
        // Check for content policy violation
        const policyError = await extractContentPolicyError(generateError);
        if (policyError) {
          setContentPolicyError({
            isOpen: true,
            explanation: policyError.explanation
          });
          return; // Don't throw, modal will handle it
        }
        throw generateError;
      }
      if (!generated?.imageUrl) throw new Error("Failed to generate infographic");

      setGeneratedImage(generated.imageUrl);
      
      toast({
        title: "Infographic Generated!",
        description: "Your infographic is ready to download.",
      });

    } catch (error: any) {
      console.error('Generation error:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Generation Failed",
        description: getFriendlyErrorMessage(error.message, "Infographic generation"),
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
      setIsGenerating(false);
    }
  };

  const handleRegenerate = async () => {
    if (!processedContent || !selectedStyle) return;
    
    try {
      setIsGenerating(true);
      const { data: generated, error: generateError } = await supabase.functions.invoke(
        'generate-infographic',
        {
          body: {
            processedContent,
            styleId: selectedStyle,
            sizeId: selectedSize
          }
        }
      );

      if (generateError) {
        // Check for content policy violation
        const policyError = await extractContentPolicyError(generateError);
        if (policyError) {
          setContentPolicyError({
            isOpen: true,
            explanation: policyError.explanation
          });
          return; // Don't throw, modal will handle it
        }
        throw generateError;
      }
      if (!generated?.imageUrl) throw new Error("Failed to generate infographic");

      setGeneratedImage(generated.imageUrl);
      
      toast({
        title: "Infographic Regenerated!",
        description: "Your new infographic is ready.",
      });

    } catch (error: any) {
      console.error('Regeneration error:', error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Regeneration Failed",
        description: getFriendlyErrorMessage(error.message, "Infographic regeneration"),
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = async (format: 'png' | 'jpg') => {
    if (!generatedImage) return;
    
    try {
      const filename = processedContent?.headline 
        ? processedContent.headline.toLowerCase().replace(/\s+/g, '-')
        : 'infographic';
      
      await downloadImage(generatedImage, filename, format);
      
      toast({
        title: "Download Started",
        description: `Downloading as ${format.toUpperCase()}...`,
      });
    } catch (error) {
      console.error('Download error:', error);
      toast({
        title: "Download Failed",
        description: "Failed to download image. Please try again.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="container max-w-7xl mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Infographic Generator</h1>
        <p className="text-muted-foreground">
          Transform your content into stunning visual infographics with AI
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: Input & Settings */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Content Input</CardTitle>
              <CardDescription>
                Paste your content (article, bullet points, stats, etc.)
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="Paste your content here... The AI will extract the key points and create an infographic."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[200px] resize-none"
              />
              <p className="text-sm text-muted-foreground mt-2">
                {content.length} characters
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Visual Style</CardTitle>
              <CardDescription>Choose a style template for your infographic</CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="classic" className="w-full">
                <TabsList className="grid grid-cols-5 w-full">
                  <TabsTrigger value="classic">Classic</TabsTrigger>
                  <TabsTrigger value="tech">Tech</TabsTrigger>
                  <TabsTrigger value="retro">Retro</TabsTrigger>
                  <TabsTrigger value="artistic">Artistic</TabsTrigger>
                  <TabsTrigger value="themed">Themed</TabsTrigger>
                </TabsList>
                
                {Object.entries(STYLE_TEMPLATES).map(([category, styles]) => (
                  <TabsContent key={category} value={category} className="mt-4">
                    <div className="grid grid-cols-2 gap-3">
                      {styles.map((style) => (
                        <button
                          key={style.id}
                          onClick={() => setSelectedStyle(style.id)}
                          className={`p-2 rounded-lg border-2 text-left transition-all hover:border-primary ${
                            selectedStyle === style.id
                              ? 'border-primary bg-primary/5'
                              : 'border-border bg-card'
                          }`}
                        >
                          <div className="aspect-square rounded-md overflow-hidden bg-muted mb-2 flex items-center justify-center">
                            <img
                              src={style.thumbnail}
                              alt={style.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                const parent = e.currentTarget.parentElement;
                                if (parent && !parent.querySelector('.fallback-text')) {
                                  const fallback = document.createElement('div');
                                  fallback.className = 'fallback-text text-xs text-muted-foreground text-center p-2';
                                  fallback.textContent = 'Preview pending';
                                  parent.appendChild(fallback);
                                }
                              }}
                            />
                          </div>
                          <div className="font-medium text-sm mb-1">{style.name}</div>
                          <div className="text-xs text-muted-foreground line-clamp-2">
                            {style.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Output Size</CardTitle>
              <CardDescription>Select dimensions for your infographic</CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup value={selectedSize} onValueChange={setSelectedSize}>
                {SIZE_PRESETS.map((size) => (
                  <div key={size.id} className="flex items-center space-x-2">
                    <RadioGroupItem value={size.id} id={size.id} />
                    <Label htmlFor={size.id} className="cursor-pointer flex-1">
                      <div className="font-medium">{size.name}</div>
                      <div className="text-xs text-muted-foreground">{size.description}</div>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>

          <Button
            onClick={handleGenerate}
            disabled={isProcessing || isGenerating || !content.trim() || !selectedStyle}
            className="w-full"
            size="lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Extracting Content...
              </>
            ) : isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating Infographic...
              </>
            ) : (
              'Generate Infographic'
            )}
          </Button>
        </div>

        {/* Right Column: Preview */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>
                {generatedImage ? 'Your generated infographic' : 'Preview will appear here'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {generatedImage ? (
                <div className="space-y-4">
                  <div className="relative rounded-lg overflow-hidden bg-muted">
                    <img
                      src={generatedImage}
                      alt="Generated infographic"
                      className="w-full h-auto"
                    />
                  </div>
                  
                  {processedContent && (
                    <div className="text-sm space-y-2 p-4 bg-muted/50 rounded-lg">
                      <div>
                        <span className="font-medium">Headline:</span> {processedContent.headline}
                      </div>
                      <div>
                        <span className="font-medium">Type:</span> {processedContent.contentType}
                      </div>
                      <div>
                        <span className="font-medium">Key Points:</span>
                        <ul className="list-disc list-inside mt-1 space-y-1">
                          {processedContent.points.map((point, i) => (
                            <li key={i}>{point}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <Button
                      onClick={handleRegenerate}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" />
                      Regenerate
                    </Button>
                    <Button
                      onClick={() => handleDownload('png')}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download PNG
                    </Button>
                    <Button
                      onClick={() => handleDownload('jpg')}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <Download className="mr-2 h-4 w-4" />
                      Download JPG
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-[400px] bg-muted rounded-lg">
                  <p className="text-muted-foreground">
                    {isProcessing || isGenerating
                      ? 'Generating your infographic...'
                      : 'Your infographic will appear here'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      
      {/* Content Policy Violation Modal */}
      <ContentPolicyModal
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ''}
        featureType="infographic"
      />
    </div>
  );
}
