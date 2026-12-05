import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, Download, RefreshCw, ChevronDown, Sparkles, Palette, Image as ImageIcon, Wand2 } from "lucide-react";
import { useNavigate } from "react-router";

const INDUSTRIES = [
  "Technology", "Fashion", "Food & Beverage", "Healthcare", "Finance", 
  "Real Estate", "Education", "Entertainment", "Sports", "Non-Profit",
  "E-commerce", "Professional Services", "Creative Agency", "Artificial Intelligence", "Other"
];

const STYLES = [
  { value: "minimalist", label: "Minimalist & Clean", description: "Simple, elegant, timeless" },
  { value: "modern", label: "Modern & Tech", description: "Contemporary, innovative" },
  { value: "vintage", label: "Vintage & Classic", description: "Retro, nostalgic" },
  { value: "bold", label: "Bold & Dramatic", description: "Strong, impactful" },
  { value: "playful", label: "Playful & Fun", description: "Energetic, friendly" },
  { value: "luxury", label: "Luxury & Elegant", description: "Premium, sophisticated" },
  { value: "abstract", label: "Abstract & Artistic", description: "Creative, unique" },
  { value: "geometric", label: "Geometric & Structured", description: "Precise, mathematical" },
  { value: "organic", label: "Organic & Natural", description: "Flowing, nature-inspired" },
  { value: "professional", label: "Professional & Corporate", description: "Trustworthy, formal" }
];

const ICON_STYLES = [
  { value: "text", label: "Text-Based", description: "Typography-focused" },
  { value: "icon", label: "Icon-Based", description: "Symbol/icon only" },
  { value: "combination", label: "Combination", description: "Icon + text" }
];

const COLOR_PRESETS = {
  Technology: ["#0066FF", "#00D4FF", "#6366F1"],
  Finance: "#1E3A8A",
  Healthcare: ["#10B981", "#3B82F6"],
  "Food & Beverage": ["#EF4444", "#F97316", "#84CC16"],
  Fashion: ["#000000", "#EC4899"],
};

export default function LogoGenerator() {
  const navigate = useNavigate();
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [tagline, setTagline] = useState("");
  const [style, setStyle] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#000000");
  const [secondaryColor, setSecondaryColor] = useState("");
  const [aiPickColors, setAiPickColors] = useState(true);
  const [iconStyle, setIconStyle] = useState("combination");
  const [additionalDetails, setAdditionalDetails] = useState("");
  const [aspectRatio, setAspectRatio] = useState("1:1");
  const [variationCount, setVariationCount] = useState(1);
  const [useAIEnhancement, setUseAIEnhancement] = useState(true);
  const [generatedLogos, setGeneratedLogos] = useState<Array<{ png: string; svg: string | null }>>([]);

  const generateLogoMutation = useMutation({
    mutationFn: async () => {
      if (!companyName || !industry || !style) {
        throw new Error("Please fill in company name, industry, and style");
      }

      toast.loading("Generating your professional logo...", { id: "logo-gen" });

      const { data, error } = await supabase.functions.invoke("generate-logo", {
        body: {
          companyName,
          industry,
          tagline,
          style,
          primaryColor: aiPickColors ? null : primaryColor,
          secondaryColor: aiPickColors ? null : secondaryColor,
          aiPickColors,
          iconStyle,
          additionalDetails,
          aspectRatio,
          variationCount,
          useAIEnhancement,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.dismiss("logo-gen");
      setGeneratedLogos(data.logos || []);
      toast.success(data.message || "Logos generated and saved to My Library!");
    },
    onError: async (error: any) => {
      toast.dismiss("logo-gen");
      console.error("Logo generation error:", error);
      const { extractFriendlyError } = await import("@/utils/friendly-errors");
      const msg = await extractFriendlyError(error, "Logo generation");
      toast.error(msg);
    },
  });

  const handleDownload = async (imageUrl: string, index: number, format: "png" | "svg") => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${companyName.replace(/\s+/g, "_")}_logo_${index + 1}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Logo downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      toast.error("Failed to download logo");
    }
  };

  const handleColorPreset = (color: string) => {
    setPrimaryColor(color);
  };

  const handleCreateBrandKit = (logoUrl: string) => {
    const params = new URLSearchParams({
      logo: logoUrl,
      companyName: companyName,
      tagline: tagline || "",
    });
    navigate(`/tools/brand-kit?${params.toString()}`);
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="text-center mb-8">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Ultimate Logo Generator
          </h1>
          <p className="text-muted-foreground text-lg">
            Create stunning, professional logos with advanced AI
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left Column - Form */}
          <div className="space-y-6">
            {/* Company Information */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Company Information</CardTitle>
                <CardDescription>Basic details about your brand</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="company-name">Company Name *</Label>
                  <Input
                    id="company-name"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder="Enter your company name"
                    maxLength={50}
                  />
                </div>
                <div>
                  <Label htmlFor="industry">Industry *</Label>
                  <Select value={industry} onValueChange={setIndustry}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select your industry" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRIES.map((ind) => (
                        <SelectItem key={ind} value={ind}>
                          {ind}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="tagline">Tagline (Optional)</Label>
                  <Input
                    id="tagline"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="Your brand's tagline"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Design Preferences */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Design Preferences</CardTitle>
                <CardDescription>Choose your visual style</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="style">Visual Style *</Label>
                  <Select value={style} onValueChange={setStyle}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a style" />
                    </SelectTrigger>
                    <SelectContent>
                      {STYLES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>
                          <div>
                            <div className="font-medium">{s.label}</div>
                            <div className="text-xs text-muted-foreground">{s.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="icon-style">Icon Style</Label>
                  <Select value={iconStyle} onValueChange={setIconStyle}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ICON_STYLES.map((is) => (
                        <SelectItem key={is.value} value={is.value}>
                          <div>
                            <div className="font-medium">{is.label}</div>
                            <div className="text-xs text-muted-foreground">{is.description}</div>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Color Scheme */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Color Scheme</CardTitle>
                <CardDescription>
                  {aiPickColors ? "AI will choose the perfect colors for your brand" : "Define your brand colors"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-sm bg-primary/5 border border-primary/20">
                  <div className="flex items-center gap-2">
                    <Palette className="h-5 w-5 text-primary" />
                    <Label htmlFor="ai-colors" className="cursor-pointer">
                      Let AI Pick Colors For Me
                    </Label>
                  </div>
                  <Switch
                    id="ai-colors"
                    checked={aiPickColors}
                    onCheckedChange={setAiPickColors}
                  />
                </div>
                <div className={`grid grid-cols-2 gap-4 transition-opacity ${aiPickColors ? "opacity-50 pointer-events-none" : ""}`}>
                  <div>
                    <Label htmlFor="primary-color">Primary Color</Label>
                    <div className="flex gap-2">
                      <Input
                        id="primary-color"
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="w-20 h-10 cursor-pointer"
                      />
                      <Input
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        placeholder="#000000"
                        className="flex-1"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="secondary-color">Secondary (Optional)</Label>
                    <div className="flex gap-2">
                      <Input
                        id="secondary-color"
                        type="color"
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        className="w-20 h-10 cursor-pointer"
                      />
                      <Input
                        value={secondaryColor}
                        onChange={(e) => setSecondaryColor(e.target.value)}
                        placeholder="#FFFFFF"
                        className="flex-1"
                      />
                    </div>
                  </div>
                </div>
                {!aiPickColors && industry && COLOR_PRESETS[industry as keyof typeof COLOR_PRESETS] && (
                  <div>
                    <Label>Industry Presets</Label>
                    <div className="flex gap-2 mt-2">
                      {(() => {
                        const preset = COLOR_PRESETS[industry as keyof typeof COLOR_PRESETS];
                        const colors = Array.isArray(preset) ? preset : [preset];
                        return colors.map((color: string, idx: number) => (
                          <button
                            key={idx}
                            onClick={() => handleColorPreset(color)}
                            className="w-10 h-10 rounded border-2 border-border hover:scale-110 transition-transform"
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ));
                      })()}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Advanced Options */}
            <Collapsible>
              <Card className="glass-card">
                <CollapsibleTrigger className="w-full">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle>Advanced Options</CardTitle>
                    <ChevronDown className="h-5 w-5" />
                  </CardHeader>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="additional-details">Additional Requirements</Label>
                      <Textarea
                        id="additional-details"
                        value={additionalDetails}
                        onChange={(e) => setAdditionalDetails(e.target.value)}
                        placeholder="Any specific requirements or ideas..."
                        rows={3}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="aspect-ratio">Aspect Ratio</Label>
                        <Select value={aspectRatio} onValueChange={setAspectRatio}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1:1">1:1 Square</SelectItem>
                            <SelectItem value="16:9">16:9 Horizontal</SelectItem>
                            <SelectItem value="9:16">9:16 Vertical</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <Label htmlFor="variations">Variations</Label>
                        <Select
                          value={variationCount.toString()}
                          onValueChange={(v) => setVariationCount(Number(v))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="1">1 Logo</SelectItem>
                            <SelectItem value="3">3 Variations</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="space-y-0.5">
                        <Label htmlFor="ai-enhancement">AI Prompt Enhancement</Label>
                        <p className="text-xs text-muted-foreground">
                          When enabled, AI rewrites your prompt for better results. Disable for precise control.
                        </p>
                      </div>
                      <Switch
                        id="ai-enhancement"
                        checked={useAIEnhancement}
                        onCheckedChange={setUseAIEnhancement}
                      />
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>

            {/* Generate Button */}
            <Button
              onClick={() => generateLogoMutation.mutate()}
              disabled={generateLogoMutation.isPending}
              className="w-full btn-glow h-12 text-lg"
              size="lg"
            >
              {generateLogoMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-5 w-5" />
                  Generate Logo
                </>
              )}
            </Button>
          </div>

          {/* Right Column - Preview */}
          <div>
            <Card className="glass-card sticky top-8">
              <CardHeader>
                <CardTitle>Preview</CardTitle>
                <CardDescription>
                  {generatedLogos.length > 0
                    ? `${generatedLogos.length} logo${generatedLogos.length > 1 ? "s" : ""} generated`
                    : "Your logos will appear here"}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {generateLogoMutation.isPending ? (
                  <div className="h-64 bg-muted rounded-sm flex flex-col items-center justify-center gap-4 p-8">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                    <div className="text-center space-y-2">
                      <p className="font-medium">Creating your logo...</p>
                      <p className="text-sm text-muted-foreground">
                        {variationCount > 1 
                          ? `Generating ${variationCount} professional variations`
                          : "Generating high-quality logo with AI"}
                      </p>
                      <p className="text-xs text-muted-foreground">This may take 10-20 seconds</p>
                    </div>
                  </div>
                ) : generatedLogos.length === 0 ? (
                  <div className="h-64 bg-muted rounded-sm flex items-center justify-center">
                    <p className="text-muted-foreground text-center px-4">
                      Fill in the form and click "Generate Logo" to create your professional logo
                    </p>
                  </div>
                ) : (
                  <div className={`grid ${generatedLogos.length > 1 ? "grid-cols-1 gap-4" : ""}`}>
                    {generatedLogos.map((logo, index) => (
                      <div key={index} className="space-y-2">
                        <div className="max-h-96 bg-white rounded-sm p-4 flex items-center justify-center border">
                          <img
                            src={logo.png}
                            alt={`Generated logo ${index + 1}`}
                            className="max-w-full max-h-80 object-contain"
                          />
                        </div>
                        <div className="flex flex-col gap-2">
                          <div className="flex gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleDownload(logo.png, index, "png")}
                              className="flex-1"
                            >
                              <Download className="mr-2 h-4 w-4" />
                              PNG
                            </Button>
                            {logo.svg && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleDownload(logo.svg!, index, "svg")}
                                className="flex-1"
                              >
                                <Download className="mr-2 h-4 w-4" />
                                SVG
                              </Button>
                            )}
                          </div>
                          {generatedLogos.length === 1 && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => generateLogoMutation.mutate()}
                                disabled={generateLogoMutation.isPending}
                                className="w-full"
                              >
                                <RefreshCw className="mr-2 h-4 w-4" />
                                Regenerate
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  navigate("/creator", {
                                    state: {
                                      type: "edit",
                                      imageUrl: logo.png
                                    }
                                  });
                                }}
                                className="w-full"
                              >
                                <ImageIcon className="mr-2 h-4 w-4" />
                                Edit in Creator
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => handleCreateBrandKit(logo.png)}
                                className="w-full btn-glow"
                              >
                                <Wand2 className="mr-2 h-4 w-4" />
                                Create Complete Brand Kit
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
