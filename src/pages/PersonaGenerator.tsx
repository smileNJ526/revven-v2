import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Copy, Sparkles, Users, Download, Trash2, Eye, ChevronDown, Info } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import ReactMarkdown from "react-markdown";
import { useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function PersonaGenerator() {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const generatorRef = useRef<HTMLDivElement>(null);
  const libraryRef = useRef<HTMLDivElement>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [formData, setFormData] = useState({
    industry: "",
    productService: "",
    pricePoint: "Mid-Market",
    targetMarket: "",
    currentInsights: "",
    geoFocus: "",
  });
  const [generatedPersonas, setGeneratedPersonas] = useState<string>("");
  const [currentPersona, setCurrentPersona] = useState<number>(0);
  const [viewingProject, setViewingProject] = useState<string | null>(null);
  const [viewingContent, setViewingContent] = useState<string>("");

  // Fetch saved persona projects
  const { data: savedProjects, isLoading: isLoadingProjects } = useQuery({
    queryKey: ["persona-projects", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("persona_projects")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const handleGenerate = async () => {
    if (!formData.industry || !formData.productService) {
      toast({
        title: "Missing Required Fields",
        description: "Please fill in Industry and Product/Service fields.",
        variant: "destructive",
      });
      return;
    }

    if (!session?.access_token) {
      toast({
        title: "Session Expired",
        description: "Please log in again to continue.",
        variant: "destructive",
      });
      navigate("/login");
      return;
    }

    setIsGenerating(true);
    setGeneratedPersonas("");
    setCurrentPersona(0);
    setViewingProject(null);
    
    let allPersonas = "";
    
    try {
      for (let i = 1; i <= 3; i++) {
        setCurrentPersona(i);
        
        if (!session?.access_token) {
          throw new Error("Session expired during generation. Please log in and try again.");
        }
        
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 90000);
        
        try {
          const { data, error } = await supabase.functions.invoke("generate-personas", {
            body: {
              industry: formData.industry,
              productService: formData.productService,
              pricePoint: formData.pricePoint,
              targetMarket: formData.targetMarket,
              currentInsights: formData.currentInsights,
              geoFocus: formData.geoFocus,
              personaNumber: i,
              previousPersonas: allPersonas || undefined,
            },
            signal: controller.signal,
          });

          clearTimeout(timeoutId);

          if (error) {
            const errorMessage = error.message || String(error);
            if (errorMessage.includes("non-2xx") || errorMessage.includes("401") || errorMessage.includes("403")) {
              throw new Error("Authentication error. Please refresh the page and try again.");
            }
            if (errorMessage.includes("429")) {
              throw new Error("Rate limit reached. Please wait a moment and try again.");
            }
            if (errorMessage.includes("402")) {
              throw new Error("Insufficient credits. Please add credits to continue.");
            }
            throw new Error(errorMessage);
          }

          if (!data?.personas) {
            throw new Error(`No persona data received for persona ${i}`);
          }

          allPersonas += (allPersonas ? "\n\n" : "") + data.personas;
          setGeneratedPersonas(allPersonas);
        } catch (error: any) {
          clearTimeout(timeoutId);
          throw error;
        }
      }
      
      setCurrentPersona(0);

      // Auto-save to database with retry
      if (user?.id) {
        let saved = false;
        for (let attempt = 0; attempt < 3 && !saved; attempt++) {
          const { error: saveError } = await supabase.from("persona_projects").insert({
            user_id: user.id,
            industry: formData.industry,
            product_service: formData.productService,
            price_point: formData.pricePoint,
            target_market: formData.targetMarket || null,
            current_insights: formData.currentInsights || null,
            geo_focus: formData.geoFocus || null,
            generated_content: allPersonas,
          });

          if (!saveError) {
            saved = true;
            queryClient.invalidateQueries({ queryKey: ["persona-projects"] });
          } else {
            console.error(`Save attempt ${attempt + 1} failed:`, saveError);
            if (attempt < 2) await new Promise(r => setTimeout(r, 1000));
          }
        }
        if (!saved) {
          toast({
            title: "⚠️ Personas generated but save failed",
            description: "Copy your personas now — they may not persist after leaving this page.",
            variant: "destructive",
          });
        }
      }

      toast({
        title: "✓ All Personas Generated & Saved!",
        description: "3 customer personas have been created and saved to your library.",
      });
    } catch (error: any) {
      console.error("Error generating personas:", error);
      setCurrentPersona(0);
      
      const errorMessage = error?.message || String(error);
      
      if (error.name === 'AbortError') {
        toast({
          title: "Generation Timeout",
          description: "Generation is taking longer than expected. Please try again.",
          variant: "destructive",
        });
      } else if (errorMessage.includes("Session expired") || errorMessage.includes("Authentication")) {
        toast({
          title: "Session Expired",
          description: "Please log in again and retry.",
          variant: "destructive",
        });
        navigate("/login");
      } else {
        toast({
          title: "Generation Failed",
          description: errorMessage || "Failed to generate personas. Please try again.",
          variant: "destructive",
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("persona_projects").delete().eq("id", id);
    if (error) {
      toast({ title: "Error deleting personas", variant: "destructive" });
      return;
    }
    if (viewingProject === id) {
      setViewingProject(null);
      setViewingContent("");
    }
    toast({ title: "✓ Personas deleted" });
    queryClient.invalidateQueries({ queryKey: ["persona-projects"] });
  };

  const handleViewProject = (project: any) => {
    setViewingProject(project.id);
    setViewingContent(project.generated_content || "");
    setGeneratedPersonas(project.generated_content || "");
  };

  const handleCopyPersona = (personaText: string) => {
    navigator.clipboard.writeText(personaText);
    toast({
      title: "✓ Copied to Clipboard",
      description: "Persona has been copied to your clipboard.",
    });
  };

  const handleCopyAll = () => {
    navigator.clipboard.writeText(generatedPersonas);
    toast({
      title: "✓ All Personas Copied",
      description: "All 3 personas have been copied to your clipboard.",
    });
  };

  const handleDownloadAll = () => {
    const blob = new Blob([generatedPersonas], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `customer-personas-${formData.industry.toLowerCase().replace(/\s+/g, "-") || "export"}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({ title: "✓ Downloaded!" });
  };

  const handleStartOver = () => {
    setFormData({
      industry: "",
      productService: "",
      pricePoint: "Mid-Market",
      targetMarket: "",
      currentInsights: "",
      geoFocus: "",
    });
    setGeneratedPersonas("");
    setViewingProject(null);
    setViewingContent("");
  };

  const parsePersonas = (text: string) => {
    const personaSections = text.split(/### PERSONA \d+:/).filter(Boolean);
    return personaSections.map((section) => {
      const lines = section.trim().split("\n");
      const name = lines[0].trim();
      const content = section.trim();
      return { name, content };
    });
  };

  const personas = generatedPersonas ? parsePersonas(generatedPersonas) : [];
  const hasSavedProjects = savedProjects && savedProjects.length > 0;

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Users className="h-8 w-8 text-primary" />
            <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Customer Persona Generator
            </h1>
          </div>
          <p className="text-muted-foreground">
            Generate 3 distinct, actionable buyer personas for your business in minutes
          </p>
        </div>

        {/* Navigation guidance banner */}
        {hasSavedProjects && !generatedPersonas && !isGenerating && (
          <Card className="mb-6 border-primary/30 bg-primary/5">
            <CardContent className="py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Info className="h-5 w-5 text-primary flex-shrink-0" />
                <p className="text-sm">
                  You have <span className="font-semibold">{savedProjects.length}</span> saved persona set{savedProjects.length !== 1 ? "s" : ""}.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => libraryRef.current?.scrollIntoView({ behavior: "smooth" })}
              >
                <ChevronDown className="mr-1 h-4 w-4" />
                View Library
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="space-y-8">
          {/* Input Section */}
          <div ref={generatorRef}>
            <Card>
              <CardHeader>
                <CardTitle>Business Details</CardTitle>
                <CardDescription>Tell us about your business and target market</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <Label htmlFor="industry">
                    Industry <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="industry"
                    value={formData.industry}
                    onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                    placeholder="e.g., SaaS, Real Estate, E-commerce, Coaching"
                    disabled={isGenerating}
                  />
                </div>

                <div>
                  <Label htmlFor="productService">
                    Product/Service <span className="text-destructive">*</span>
                  </Label>
                  <Textarea
                    id="productService"
                    value={formData.productService}
                    onChange={(e) => setFormData({ ...formData, productService: e.target.value })}
                    placeholder="Describe what you sell and its key benefits"
                    rows={3}
                    disabled={isGenerating}
                  />
                </div>

                <div>
                  <Label>
                    Price Point <span className="text-destructive">*</span>
                  </Label>
                  <RadioGroup
                    value={formData.pricePoint}
                    onValueChange={(value) => setFormData({ ...formData, pricePoint: value })}
                    disabled={isGenerating}
                    className="flex gap-4 mt-2"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Budget" id="budget" />
                      <Label htmlFor="budget" className="cursor-pointer">Budget</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Mid-Market" id="mid-market" />
                      <Label htmlFor="mid-market" className="cursor-pointer">Mid-Market</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="Premium" id="premium" />
                      <Label htmlFor="premium" className="cursor-pointer">Premium</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div>
                  <Label htmlFor="targetMarket">Target Market (Optional)</Label>
                  <Input
                    id="targetMarket"
                    value={formData.targetMarket}
                    onChange={(e) => setFormData({ ...formData, targetMarket: e.target.value })}
                    placeholder="e.g., Small business owners, Enterprise CMOs"
                    disabled={isGenerating}
                  />
                </div>

                <div>
                  <Label htmlFor="currentInsights">Current Customer Insights (Optional)</Label>
                  <Textarea
                    id="currentInsights"
                    value={formData.currentInsights}
                    onChange={(e) => setFormData({ ...formData, currentInsights: e.target.value })}
                    placeholder="Any data about your current customers (demographics, feedback, patterns)"
                    rows={3}
                    disabled={isGenerating}
                  />
                </div>

                <div>
                  <Label htmlFor="geoFocus">Geographic Focus (Optional)</Label>
                  <Input
                    id="geoFocus"
                    value={formData.geoFocus}
                    onChange={(e) => setFormData({ ...formData, geoFocus: e.target.value })}
                    placeholder="e.g., United States, Urban areas, Global"
                    disabled={isGenerating}
                  />
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="w-full"
                  size="lg"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      {currentPersona > 0 ? `Generating Persona ${currentPersona}/3...` : 'Starting Generation...'}
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-5 w-5" />
                      Generate 3 Personas
                    </>
                  )}
                </Button>
                
                {!generatedPersonas && !isGenerating && (
                  <p className="text-xs text-muted-foreground text-center">
                    Generation typically takes 3-5 minutes total
                  </p>
                )}
                
                {isGenerating && currentPersona > 0 && (
                  <p className="text-xs text-muted-foreground text-center">
                    Each persona takes ~1-2 minutes to generate
                  </p>
                )}

                {generatedPersonas && (
                  <Button
                    onClick={handleStartOver}
                    variant="outline"
                    className="w-full"
                  >
                    Start Over
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Output Section */}
          <div className="w-full">
            {isGenerating ? (
              <div className="space-y-6">
                {[1, 2, 3].map((i) => (
                  <Card key={i}>
                    <CardHeader>
                      <Skeleton className="h-8 w-3/4" />
                      <Skeleton className="h-4 w-1/2 mt-2" />
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-4 w-3/4" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : generatedPersonas ? (
              <div className="space-y-6">
                <div className="flex justify-end gap-2">
                  <Button onClick={handleDownloadAll} variant="outline" size="sm">
                    <Download className="mr-2 h-4 w-4" />
                    Download All Personas
                  </Button>
                  <Button onClick={handleCopyAll} variant="outline" size="sm">
                    <Copy className="mr-2 h-4 w-4" />
                    Copy All Personas
                  </Button>
                </div>

                {personas.map((persona, index) => (
                  <Card key={index} className="overflow-hidden">
                    <CardHeader className="bg-muted/50">
                      <div className="flex items-start justify-between">
                        <CardTitle className="text-2xl">Persona {index + 1}: {persona.name}</CardTitle>
                        <Button
                          onClick={() => handleCopyPersona(persona.content)}
                          variant="ghost"
                          size="sm"
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="pt-6">
                      <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
                        <ReactMarkdown
                          components={{
                            h1: ({ children }) => <h1 className="text-2xl font-bold mb-4 mt-6">{children}</h1>,
                            h2: ({ children }) => <h2 className="text-xl font-semibold mb-3 mt-5">{children}</h2>,
                            h3: ({ children }) => <h3 className="text-lg font-semibold mb-2 mt-4">{children}</h3>,
                            ul: ({ children }) => <ul className="list-disc ml-6 space-y-1 my-3">{children}</ul>,
                            ol: ({ children }) => <ol className="list-decimal ml-6 space-y-1 my-3">{children}</ol>,
                            li: ({ children }) => <li className="text-muted-foreground">{children}</li>,
                            p: ({ children }) => <p className="mb-3 text-muted-foreground">{children}</p>,
                            strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                          }}
                        >
                          {persona.content}
                        </ReactMarkdown>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : null}
          </div>

          {/* Saved Personas Library */}
          <div ref={libraryRef}>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  My Saved Personas
                </CardTitle>
                <CardDescription>Your previously generated persona sets</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoadingProjects ? (
                  <div className="space-y-3">
                    <Skeleton className="h-16 w-full" />
                    <Skeleton className="h-16 w-full" />
                  </div>
                ) : !hasSavedProjects ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-3 opacity-40" />
                    <p>No saved personas yet. Generate your first set above!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {savedProjects.map((project) => (
                      <div
                        key={project.id}
                        className={`flex items-center justify-between p-4 rounded-lg border transition-colors ${
                          viewingProject === project.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-medium truncate">
                            {project.industry}{project.product_service ? ` — ${project.product_service}` : ""}
                          </p>
                          <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                            <span>{project.price_point}</span>
                            {project.target_market && <span>• {project.target_market}</span>}
                            <span>• {new Date(project.created_at).toLocaleDateString()}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant={viewingProject === project.id ? "default" : "outline"}
                            size="sm"
                            onClick={() => handleViewProject(project)}
                          >
                            <Eye className="h-4 w-4 mr-1" />
                            View
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete this persona set?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete the personas for "{project.industry}". This cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleDelete(project.id)}>
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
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
