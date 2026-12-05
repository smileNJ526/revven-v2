import { useEffect, useState, type ReactNode } from "react";

import "./_theme.css";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  ArrowLeft,
  Moon,
  Sun,
  Loader2,
  Download,
  RefreshCw,
  Image as ImageIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

// ── ToolShell chrome inlined verbatim (sandbox: no router / no theme ctx) ──

interface ToolShellProps {
  icon: ReactNode;
  title: string;
  subtitle?: string;
  headerActions?: ReactNode;
  children: ReactNode;
  maxWidthClassName?: string;
  backTo?: string;
}

function ToolShell({
  icon,
  title,
  subtitle,
  headerActions,
  children,
  maxWidthClassName = "max-w-7xl",
  backTo = "/v2/tools",
}: ToolShellProps) {
  const [isDark, setIsDark] = useState(true);
  useEffect(() => {
    // no-op in sandbox (real app persists to localStorage)
  }, [isDark]);

  return (
    <div
      className={`v2-theme ${isDark ? "dark" : ""} min-h-[100dvh] bg-background font-sans text-foreground selection:bg-primary/20 flex flex-col antialiased`}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-md px-6 py-4">
        <div className={`${maxWidthClassName} mx-auto flex items-center gap-4`}>
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <a href={backTo} aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </a>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-sm shrink-0">
              {icon}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl font-bold tracking-tight text-foreground leading-tight truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="text-xs text-muted-foreground font-medium truncate">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 shrink-0">
            {headerActions}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDark((d) => !d)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={
                isDark ? "Switch to light mode" : "Switch to dark mode"
              }
            >
              {isDark ? (
                <Sun className="h-5 w-5" />
              ) : (
                <Moon className="h-5 w-5" />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-8">
        <div className={`${maxWidthClassName} mx-auto`}>{children}</div>
      </main>
    </div>
  );
}

// Style templates organized by category
const STYLE_TEMPLATES = {
  classic: [
    { id: "whiteboard", name: "Whiteboard", description: "Hand-drawn marker sketches", thumbnail: "" },
    { id: "chalkboard", name: "Chalkboard", description: "Chalk on green board", thumbnail: "" },
    { id: "stickyNotes", name: "Sticky Notes", description: "Colorful notes on corkboard", thumbnail: "" },
    { id: "notebook", name: "Notebook Paper", description: "College ruled paper", thumbnail: "" },
    { id: "lockerRoom", name: "Locker Room", description: "Sports whiteboard", thumbnail: "" },
  ],
  tech: [
    { id: "blueprint", name: "Blueprint", description: "Technical drawing style", thumbnail: "" },
    { id: "neonCyberpunk", name: "Neon Cyberpunk", description: "Glowing futuristic tech", thumbnail: "" },
    { id: "isometric3D", name: "Isometric 3D", description: "Modern tech startup", thumbnail: "" },
    { id: "minimalist", name: "Minimalist", description: "Ultra-clean design", thumbnail: "" },
    { id: "subwayMap", name: "Subway Map", description: "Transit wayfinding", thumbnail: "" },
    { id: "spaceMission", name: "Space Mission", description: "NASA mission control", thumbnail: "" },
  ],
  retro: [
    { id: "retroPoster", name: "Retro Poster", description: "Mid-century advertising", thumbnail: "" },
    { id: "newspaper", name: "Newspaper", description: "Vintage editorial", thumbnail: "" },
    { id: "vintagePostcard", name: "Vintage Postcard", description: "Travel postcard", thumbnail: "" },
    { id: "dinerMenu", name: "Diner Menu", description: "1950s American diner", thumbnail: "" },
    { id: "neonDinerSign", name: "Neon Diner Sign", description: "Roadside neon", thumbnail: "" },
    { id: "recipeCard", name: "Recipe Card", description: "Vintage kitchen card", thumbnail: "" },
  ],
  artistic: [
    { id: "comicBook", name: "Comic Book", description: "Pop art style", thumbnail: "" },
    { id: "polaroidWall", name: "Polaroid Wall", description: "Pinned photos", thumbnail: "" },
    { id: "tornPaperCollage", name: "Torn Paper Collage", description: "Mixed media art", thumbnail: "" },
    { id: "blacklightPoster", name: "Blacklight Poster", description: "Psychedelic 70s", thumbnail: "" },
    { id: "stainedGlass", name: "Stained Glass", description: "Medieval cathedral", thumbnail: "" },
    { id: "jungleExplorer", name: "Jungle Explorer", description: "Field journal", thumbnail: "" },
  ],
  themed: [
    { id: "videoGameUI", name: "Video Game UI", description: "Retro 8-bit arcade", thumbnail: "" },
    { id: "labReport", name: "Lab Report", description: "Scientific research", thumbnail: "" },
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

// ── Populated result-state mock data (same shape as the real page) ──────
const MOCK_CONTENT =
  "Our Q3 growth report shows email revenue climbed 42% quarter-over-quarter, " +
  "driven by a re-engagement sequence that recovered 3,100 dormant subscribers. " +
  "Average order value rose to $128, list churn fell below 1.4%, and the new " +
  "welcome flow now converts 6.8% of new sign-ups within the first 48 hours.";

const MOCK_PROCESSED: ProcessedContent = {
  headline: "Q3 Email Revenue Grew 42%",
  contentType: "Business report",
  points: [
    "Email revenue up 42% quarter-over-quarter",
    "3,100 dormant subscribers re-engaged",
    "Average order value climbed to $128",
    "List churn dropped below 1.4%",
    "Welcome flow converts 6.8% in 48 hours",
  ],
};

// A realistic generated infographic rendered as an inline SVG data URI so the
// result state always paints (the real page uses a generated image URL).
const MOCK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900" viewBox="0 0 900 900">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#111014"/>
      <stop offset="1" stop-color="#1a1610"/>
    </linearGradient>
    <linearGradient id="bar" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0" stop-color="#7a5a1f"/>
      <stop offset="1" stop-color="#d6a94a"/>
    </linearGradient>
  </defs>
  <rect width="900" height="900" fill="url(#bg)"/>
  <text x="60" y="110" fill="#e8dcc2" font-family="Georgia, serif" font-size="52" font-weight="700">Q3 Email Revenue</text>
  <text x="60" y="170" fill="#d6a94a" font-family="Georgia, serif" font-size="52" font-weight="700">Grew 42%</text>
  <rect x="60" y="200" width="120" height="4" fill="#d6a94a"/>
  <g>
    <rect x="90"  y="640" width="90" height="120" rx="8" fill="url(#bar)"/>
    <rect x="240" y="560" width="90" height="200" rx="8" fill="url(#bar)"/>
    <rect x="390" y="470" width="90" height="290" rx="8" fill="url(#bar)"/>
    <rect x="540" y="400" width="90" height="360" rx="8" fill="url(#bar)"/>
    <rect x="690" y="300" width="90" height="460" rx="8" fill="url(#bar)"/>
  </g>
  <text x="135" y="790" fill="#8a8172" font-family="Arial" font-size="26" text-anchor="middle">Q3'23</text>
  <text x="285" y="790" fill="#8a8172" font-family="Arial" font-size="26" text-anchor="middle">Q4'23</text>
  <text x="435" y="790" fill="#8a8172" font-family="Arial" font-size="26" text-anchor="middle">Q1'24</text>
  <text x="585" y="790" fill="#8a8172" font-family="Arial" font-size="26" text-anchor="middle">Q2'24</text>
  <text x="735" y="790" fill="#8a8172" font-family="Arial" font-size="26" text-anchor="middle">Q3'24</text>
  <text x="60" y="300" fill="#e8dcc2" font-family="Arial" font-size="30" font-weight="700">$128</text>
  <text x="60" y="335" fill="#8a8172" font-family="Arial" font-size="22">Avg. order value</text>
  <text x="60" y="410" fill="#e8dcc2" font-family="Arial" font-size="30" font-weight="700">3,100</text>
  <text x="60" y="445" fill="#8a8172" font-family="Arial" font-size="22">Subscribers re-engaged</text>
</svg>`);

export default function CurrentWorkspace() {
  return (
    <ToolShell
      icon={<ImageIcon className="h-5 w-5" />}
      title="Infographic Generator"
      subtitle="Turn your content into a shareable infographic"
    >
      <V2InfographicGeneratorContent />
    </ToolShell>
  );
}

function V2InfographicGeneratorContent() {
  const [content, setContent] = useState(MOCK_CONTENT);
  const [processedContent] = useState<ProcessedContent | null>(MOCK_PROCESSED);
  const [selectedStyle, setSelectedStyle] = useState<string | null>("minimalist");
  const [erroredThumbnails, setErroredThumbnails] = useState<
    Record<string, boolean>
  >({});
  const [selectedSize, setSelectedSize] = useState("square");
  const [isProcessing] = useState(false);
  const [isGenerating] = useState(false);
  const [generatedImage] = useState<string | null>(MOCK_IMAGE);

  const handleGenerate = () => {};
  const handleRegenerate = () => {};
  const handleDownload = (_format: "png" | "jpg") => {};

  return (
    <div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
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
              <Label htmlFor="infographic-content" className="sr-only">
                Content
              </Label>
              <Textarea
                id="infographic-content"
                placeholder="Paste your content here... The AI will extract the key points and create an infographic."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="min-h-[200px] resize-none"
              />
              <p className="mt-2 text-sm text-muted-foreground">
                {content.length} characters
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Visual Style</CardTitle>
              <CardDescription>
                Choose a style template for your infographic
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="tech" className="w-full">
                <TabsList className="grid w-full grid-cols-5">
                  <TabsTrigger value="classic">Classic</TabsTrigger>
                  <TabsTrigger value="tech">Tech</TabsTrigger>
                  <TabsTrigger value="retro">Retro</TabsTrigger>
                  <TabsTrigger value="artistic">Artistic</TabsTrigger>
                  <TabsTrigger value="themed">Themed</TabsTrigger>
                </TabsList>

                {Object.entries(STYLE_TEMPLATES).map(([category, styles]) => (
                  <TabsContent key={category} value={category} className="mt-4">
                    <ToggleGroup
                      type="single"
                      value={selectedStyle ?? ""}
                      onValueChange={(value) => {
                        if (value) setSelectedStyle(value);
                      }}
                      className="grid grid-cols-2 gap-3"
                    >
                      {styles.map((style) => (
                        <ToggleGroupItem
                          key={style.id}
                          value={style.id}
                          aria-label={`${style.name} style — ${style.description}`}
                          className={cn(
                            "h-auto flex-col items-stretch rounded-lg border-2 p-2 text-left font-normal text-foreground transition-all",
                            "hover:border-primary hover:bg-transparent hover:text-foreground",
                            "data-[state=on]:border-primary data-[state=on]:bg-primary/5 data-[state=on]:text-foreground",
                            "data-[state=off]:border-border data-[state=off]:bg-card",
                          )}
                        >
                          <div className="mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                            {erroredThumbnails[style.id] || !style.thumbnail ? (
                              <div className="p-2 text-center text-xs text-muted-foreground">
                                Preview pending
                              </div>
                            ) : (
                              <img
                                src={style.thumbnail}
                                alt={style.name}
                                className="h-full w-full object-cover"
                                loading="lazy"
                                onError={() =>
                                  setErroredThumbnails((prev) => ({
                                    ...prev,
                                    [style.id]: true,
                                  }))
                                }
                              />
                            )}
                          </div>
                          <div className="mb-1 text-sm font-medium">
                            {style.name}
                          </div>
                          <div className="line-clamp-2 text-xs font-normal text-muted-foreground">
                            {style.description}
                          </div>
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Output Size</CardTitle>
              <CardDescription>
                Select dimensions for your infographic
              </CardDescription>
            </CardHeader>
            <CardContent>
              <RadioGroup value={selectedSize} onValueChange={setSelectedSize}>
                {SIZE_PRESETS.map((size) => (
                  <div key={size.id} className="flex items-center space-x-2">
                    <RadioGroupItem value={size.id} id={size.id} />
                    <Label htmlFor={size.id} className="flex-1 cursor-pointer">
                      <div className="font-medium">{size.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {size.description}
                      </div>
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </CardContent>
          </Card>

          <Button
            onClick={handleGenerate}
            disabled={
              isProcessing || isGenerating || !content.trim() || !selectedStyle
            }
            className="w-full"
            size="lg"
          >
            {isProcessing ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Extracting Content...
              </>
            ) : isGenerating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
                Generating Infographic...
              </>
            ) : (
              "Generate Infographic"
            )}
          </Button>
        </div>

        {/* Right Column: Preview */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Preview</CardTitle>
              <CardDescription>
                {generatedImage
                  ? "Your generated infographic"
                  : "Preview will appear here"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {generatedImage ? (
                <div className="space-y-4">
                  <div className="relative overflow-hidden rounded-lg bg-muted">
                    <img
                      src={generatedImage}
                      alt="Generated infographic"
                      className="h-auto w-full"
                    />
                  </div>

                  {processedContent && (
                    <div className="space-y-2 rounded-lg bg-muted/50 p-4 text-sm">
                      <div>
                        <span className="font-medium">Headline:</span>{" "}
                        {processedContent.headline}
                      </div>
                      <div>
                        <span className="font-medium">Type:</span>{" "}
                        {processedContent.contentType}
                      </div>
                      <div>
                        <span className="font-medium">Key Points:</span>
                        <ul className="mt-1 list-inside list-disc space-y-1">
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
                      <RefreshCw className="mr-2 h-4 w-4" aria-hidden />
                      Regenerate
                    </Button>
                    <Button
                      onClick={() => handleDownload("png")}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <Download className="mr-2 h-4 w-4" aria-hidden />
                      Download PNG
                    </Button>
                    <Button
                      onClick={() => handleDownload("jpg")}
                      disabled={isGenerating}
                      variant="outline"
                      className="flex-1"
                    >
                      <Download className="mr-2 h-4 w-4" aria-hidden />
                      Download JPG
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex h-[400px] items-center justify-center rounded-lg bg-muted">
                  <p className="text-muted-foreground">
                    {isProcessing || isGenerating
                      ? "Generating your infographic..."
                      : "Your infographic will appear here"}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
