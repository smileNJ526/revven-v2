import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, Wand2, RefreshCw, Sparkles, Save, X, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { downloadImage } from "@/lib/image-utils";

export default function AppDesigner() {
  const { user } = useAuth();
  const [referenceImages, setReferenceImages] = useState<string[]>([]);
  const [businessNiche, setBusinessNiche] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [laptopMockup, setLaptopMockup] = useState<string | null>(null);
  const [designPrompt, setDesignPrompt] = useState("");
  const [additionalContext, setAdditionalContext] = useState("");
  const [loading, setLoading] = useState(false);
  const [mockupLoading, setMockupLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState<"upload" | "preview" | "prompt" | "creating">("upload");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const newImages = [...referenceImages];
        newImages[index] = reader.result as string;
        setReferenceImages(newImages);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = (index: number) => {
    const newImages = [...referenceImages];
    newImages.splice(index, 1);
    setReferenceImages(newImages);
    toast.success("Image removed");
  };

  const handleGenerateHero = async () => {
    if (referenceImages.length !== 3) {
      toast.error("Please upload all 3 reference images");
      return;
    }
    if (!businessNiche || !businessName) {
      toast.error("Please enter business niche and name");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-hero-image", {
        body: {
          referenceImages,
          businessNiche,
          businessName,
        },
      });

      if (error) throw error;

      setGeneratedImage(data.image);
      setStep("preview");
      toast.success("Hero section generated!");
    } catch (error) {
      console.error("Error generating hero:", error);
      toast.error("Failed to generate hero section");
    } finally {
      setLoading(false);
    }
  };

  const handleRedoWithContext = async () => {
    if (!additionalContext.trim()) {
      toast.error("Please add some context for improvement");
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-hero-image", {
        body: {
          referenceImages,
          businessNiche,
          businessName,
          additionalContext,
        },
      });

      if (error) throw error;

      setGeneratedImage(data.image);
      setAdditionalContext("");
      toast.success("Hero section regenerated!");
    } catch (error) {
      console.error("Error regenerating hero:", error);
      toast.error("Failed to regenerate hero section");
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePrompt = async () => {
    if (!generatedImage) {
      toast.error("No generated image found");
      return;
    }

    setLoading(true);
    console.log("Starting prompt generation...");
    try {
      const { data, error } = await supabase.functions.invoke("generate-app-prompt", {
        body: { image: generatedImage },
      });

      if (error) {
        console.error("Supabase function error:", error);
        throw error;
      }

      console.log("Prompt generated successfully:", data);
      setDesignPrompt(data.prompt);
      setStep("prompt");
      toast.success("Design prompt generated!");
    } catch (error) {
      console.error("Error generating prompt:", error);
      toast.error("Failed to generate design prompt");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateApp = async () => {
    if (!designPrompt) return;

    setLoading(true);
    setStep("creating");
    try {
      // Add client-side timeout to prevent infinite spinner
      const invokePromise = supabase.functions.invoke("create-lovable-app", {
        body: { prompt: designPrompt },
      });
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timed out. Please try again with a simpler prompt.")), 120000)
      );
      const { data, error } = await Promise.race([invokePromise, timeoutPromise]) as Awaited<typeof invokePromise>;

      if (error) throw error;

      toast.success("App created successfully! Check your Lovable dashboard.");
      setStep("prompt");
    } catch (error: any) {
      console.error("Error creating app:", error);
      // Extract meaningful error message from edge function response
      let errorMessage = "Failed to create app";
      try {
        if (error?.context?.json) {
          const errorBody = await error.context.json();
          if (errorBody?.error) errorMessage = errorBody.error;
        }
      } catch {}
      toast.error(errorMessage);
      setStep("prompt");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMockup = async () => {
    if (!generatedImage) {
      toast.error("No generated image found");
      return;
    }

    setMockupLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-laptop-mockup", {
        body: { image: generatedImage },
      });

      if (error) throw error;

      setLaptopMockup(data.image);
      toast.success("Laptop mockup created!");
    } catch (error) {
      console.error("Error generating mockup:", error);
      toast.error("Failed to generate laptop mockup");
    } finally {
      setMockupLoading(false);
    }
  };

  const handleDownloadMockup = async (format: 'png' | 'jpg') => {
    if (!laptopMockup) return;
    
    try {
      const filename = `${businessName}-mockup`;
      await downloadImage(laptopMockup, filename, format);
      toast.success(`Mockup downloaded as ${format.toUpperCase()}!`);
    } catch (error) {
      toast.error("Failed to download mockup");
    }
  };

  const handleCopyMockup = async () => {
    if (!laptopMockup) return;
    
    try {
      const response = await fetch(laptopMockup);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ [blob.type]: blob })
      ]);
      toast.success("Mockup copied to clipboard!");
    } catch (error) {
      console.error("Error copying mockup:", error);
      toast.error("Failed to copy mockup");
    }
  };

  const handleSavePrompt = async () => {
    if (!designPrompt || !user) return;

    setSaving(true);
    try {
      const originalPromptText = `Business: ${businessName} (${businessNiche})\n\nReference-inspired hero section design`;

      const { error } = await supabase.from("prompts").insert({
        user_id: user.id,
        title: `${businessName} - App Design`,
        category: "App Design",
        original_prompt: originalPromptText,
        enhanced_prompt: designPrompt,
        complexity_level: "high",
        image_url: generatedImage,
        techniques_used: ["AI Image Generation", "Design Analysis", "Hero Section Design", "App Builder"],
        usage_notes: "Generated with App Designer tool for creating Lovable apps",
      });

      if (error) throw error;

      toast.success("Saved to My Prompts!");
    } catch (error) {
      console.error("Error saving prompt:", error);
      toast.error("Failed to save prompt");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8 text-center">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              App Designer
            </h1>
            <p className="text-muted-foreground">
              Transform your vision into a stunning Lovable design
            </p>
          </div>

          {step === "upload" && (
            <Card className="glass-card border-primary/20">
              <CardHeader>
                <CardTitle>Upload Reference Images</CardTitle>
                <CardDescription>
                  Upload 3 reference images from your favorite apps. Need inspiration? Check out{" "}
                  <a
                    href="https://dribbble.com/search/landing%20page"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Dribbble
                  </a>
                  ,{" "}
                  <a
                    href="https://land-book.com/design/landing-page"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Land Book
                  </a>
                  , or{" "}
                  <a
                    href="https://craftwork.design/curated/websites"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    Craftwork
                  </a>
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-3 gap-4">
                  {[0, 1, 2].map((index) => (
                    <div key={index} className="space-y-2">
                      <Label>Reference {index + 1}</Label>
                      <div className="relative aspect-square border-2 border-dashed border-primary/20 rounded-sm overflow-hidden hover:border-primary/40 transition-colors">
                        {referenceImages[index] ? (
                          <>
                            <img
                              src={referenceImages[index]}
                              alt={`Reference ${index + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(index)}
                              className="absolute top-2 right-2 bg-destructive text-destructive-foreground rounded-full p-1 hover:bg-destructive/90 transition-colors"
                              aria-label="Remove image"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </>
                        ) : (
                          <label className="flex items-center justify-center w-full h-full cursor-pointer">
                            <Upload className="h-8 w-8 text-muted-foreground" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleImageUpload(e, index)}
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="niche">Business Niche</Label>
                    <Input
                      id="niche"
                      placeholder="e.g., Real Estate, SaaS, E-commerce"
                      value={businessNiche}
                      onChange={(e) => setBusinessNiche(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="name">Business Name</Label>
                    <Input
                      id="name"
                      placeholder="e.g., Revven"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={handleGenerateHero}
                  disabled={loading || referenceImages.length !== 3 || !businessNiche || !businessName}
                  className="w-full"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                      Generating Hero Section...
                    </>
                  ) : (
                    <>
                      <Wand2 className="mr-2 h-4 w-4" />
                      Generate Hero Section
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          )}

          {step === "preview" && generatedImage && (
            <Card className="glass-card border-primary/20">
              <CardHeader>
                <CardTitle>Generated Hero Section</CardTitle>
                <CardDescription>Review and refine your hero section</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Hero Design</Label>
                    <div className="aspect-video border border-primary/20 rounded-sm overflow-hidden">
                      <img src={generatedImage} alt="Generated Hero" className="w-full h-full object-cover" />
                    </div>
                  </div>
                  
                  {laptopMockup && (
                    <div className="space-y-2">
                      <Label>Laptop Mockup</Label>
                      <div className="aspect-video border border-primary/20 rounded-sm overflow-hidden bg-muted">
                        <img src={laptopMockup} alt="Laptop Mockup" className="w-full h-full object-cover" />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button type="button" onClick={() => handleDownloadMockup('png')} variant="outline" size="sm">
                          <Download className="h-4 w-4 mr-2" />
                          PNG
                        </Button>
                        <Button type="button" onClick={() => handleDownloadMockup('jpg')} variant="outline" size="sm">
                          <Download className="h-4 w-4 mr-2" />
                          JPG
                        </Button>
                        <Button type="button" onClick={handleCopyMockup} variant="outline" size="sm" className="col-span-2">
                          Copy
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {!laptopMockup && (
                  <Button 
                    type="button" 
                    onClick={handleGenerateMockup} 
                    disabled={mockupLoading} 
                    variant="outline" 
                    className="w-full"
                  >
                    {mockupLoading ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Creating Mockup...
                      </>
                    ) : (
                      <>
                        <Wand2 className="mr-2 h-4 w-4" />
                        Generate Laptop Mockup
                      </>
                    )}
                  </Button>
                )}

                <div className="space-y-2">
                  <Label htmlFor="context">Additional Context (Optional)</Label>
                  <Textarea
                    id="context"
                    placeholder="Add any improvements or changes you'd like to make..."
                    value={additionalContext}
                    onChange={(e) => setAdditionalContext(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="flex gap-2">
                  <Button type="button" onClick={handleRedoWithContext} disabled={loading} variant="outline" className="flex-1">
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Redo with Context
                  </Button>
                  <Button type="button" onClick={handleGeneratePrompt} disabled={loading} className="flex-1">
                    {loading ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate Prompt
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === "prompt" && designPrompt && (
            <Card className="glass-card border-primary/20">
              <CardHeader>
                <CardTitle>Design Prompt</CardTitle>
                <CardDescription>Ready to create your Lovable app</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="p-4 bg-muted/50 rounded-sm border border-primary/20">
                  <pre className="whitespace-pre-wrap text-sm">{designPrompt}</pre>
                </div>

                <div className="flex gap-2">
                  <Button type="button" onClick={handleSavePrompt} disabled={saving} variant="outline" className="flex-1">
                    {saving ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="mr-2 h-4 w-4" />
                        Save to My Prompts
                      </>
                    )}
                  </Button>
                  <Button type="button" onClick={handleCreateApp} disabled={loading} className="flex-1" size="lg">
                    {loading ? (
                      <>
                        <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                        Creating App...
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Create Lovable App
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === "creating" && (
            <Card className="glass-card border-primary/20 text-center py-12">
              <CardContent>
                <div className="flex flex-col items-center gap-4">
                  <RefreshCw className="h-12 w-12 text-primary animate-spin" />
                  <h3 className="text-xl font-semibold">Creating Your App</h3>
                  <p className="text-muted-foreground">
                    This may take a few moments. Your app is being generated with GPT-5...
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
