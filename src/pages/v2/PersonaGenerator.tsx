import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { 
  Loader2, Copy, Sparkles, Users, Download, Trash2, Eye, 
  Briefcase, Target, Globe, Lightbulb, MapPin, Search, 
  LayoutDashboard, Clock, X, FileText, RotateCcw, ArrowLeft, Moon, Sun 
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import ReactMarkdown from "react-markdown";
import { useNavigate, Link } from "react-router";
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
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function PersonaGenerator() {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const generatorRef = useRef<HTMLDivElement>(null);
  
  const [activeTab, setActiveTab] = useState<"workspace" | "library">("workspace");

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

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
    setActiveTab("workspace");
    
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
      navigate("/v2/login");
      return;
    }

    setIsGenerating(true);
    setGeneratedPersonas("");
    setCurrentPersona(0);
    setViewingProject(null);
    setViewingContent("");
    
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
            title: "Personas generated but save failed",
            description: "Copy your personas now — they may not persist after leaving this page.",
            variant: "destructive",
          });
        }
      }

      toast({
        title: "All Personas Generated & Saved!",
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
        navigate("/v2/login");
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
      setGeneratedPersonas("");
      setActiveTab("library");
    }
    toast({ title: "Personas deleted" });
    queryClient.invalidateQueries({ queryKey: ["persona-projects"] });
  };

  const handleViewProject = (project: any) => {
    setViewingProject(project.id);
    setViewingContent(project.generated_content || "");
    setGeneratedPersonas(project.generated_content || "");
    setActiveTab("workspace");
    
    // Optional: Smooth scroll to top on mobile when viewing
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseProject = () => {
    setViewingProject(null);
    setViewingContent("");
    setGeneratedPersonas("");
    setActiveTab("library");
  };

  const handleCopyPersona = (personaText: string) => {
    navigator.clipboard.writeText(personaText);
    toast({
      title: "Copied to Clipboard",
      description: "Persona has been copied to your clipboard.",
    });
  };

  const handleCopyAll = () => {
    navigator.clipboard.writeText(generatedPersonas);
    toast({
      title: "All Personas Copied",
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
    toast({ title: "Downloaded!" });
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
    setActiveTab("workspace");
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

  // Render helpers
  const renderWorkspace = () => {
    if (!isGenerating && !generatedPersonas) {
      return (
        <div className="flex flex-col items-center justify-center py-24 px-4 text-center rounded-2xl border border-dashed border-border/80 bg-muted/20">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 text-primary shadow-sm border border-primary/20">
            <Search className="h-8 w-8" />
          </div>
          <h3 className="text-xl font-semibold mb-2 text-foreground">No active workspace</h3>
          <p className="text-muted-foreground max-w-sm mb-8 text-sm leading-relaxed">
            Fill out your business details on the left and hit generate to create detailed buyer personas, or load a saved project from your library.
          </p>
          <Button variant="outline" onClick={() => setActiveTab("library")} className="bg-background shadow-sm hover:bg-muted font-medium">
            Browse Library
          </Button>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/40 gap-4">
          <div>
            {viewingProject ? (
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 font-medium px-2 py-0.5 rounded-md border-primary/10">
                  Saved Project
                </Badge>
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground" onClick={handleCloseProject}>
                  <X className="h-3 w-3 mr-1" /> Close
                </Button>
              </div>
            ) : isGenerating ? (
               <div className="flex items-center gap-2 mb-2 text-primary text-sm font-semibold">
                 <Loader2 className="h-4 w-4 animate-spin" />
                 Processing Analysis
               </div>
            ) : null}
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              {viewingProject ? "Persona Analysis" : (isGenerating ? "Crafting Personas" : "Generated Personas")}
            </h2>
          </div>
          
          {!isGenerating && generatedPersonas && (
            <div className="flex items-center gap-2">
              <Button onClick={handleDownloadAll} variant="outline" size="sm" className="h-9 shadow-sm bg-background hover:bg-muted">
                <Download className="mr-2 h-4 w-4" />
                Export .txt
              </Button>
              <Button onClick={handleCopyAll} variant="default" size="sm" className="h-9 shadow-sm">
                <Copy className="mr-2 h-4 w-4" />
                Copy All
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-6 pb-12">
          {[0, 1, 2].map((idx) => {
            const personaNum = idx + 1;
            const personaData = personas[idx];
            const isCurrentlyGenerating = isGenerating && currentPersona === personaNum;
            const isWaiting = isGenerating && personaNum > currentPersona;

            if (personaData) {
              return (
                <Card key={idx} className="overflow-hidden border-border/60 shadow-sm bg-card transition-all duration-300 group">
                  <CardHeader className="bg-muted/30 py-4 px-6 border-b border-border/40 flex flex-row items-start justify-between space-y-0">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-base shadow-sm border border-primary/20 shrink-0">
                        {personaNum}
                      </div>
                      <CardTitle className="text-xl font-semibold tracking-tight text-foreground">
                        {personaData.name.replace(/### PERSONA \d+:/, '').replace(/\*/g, '').trim()}
                      </CardTitle>
                    </div>
                    <Button
                      onClick={() => handleCopyPersona(personaData.content)}
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Copy this persona"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </CardHeader>
                  <CardContent className="p-6 md:p-8">
                    <div className="prose prose-sm prose-slate dark:prose-invert max-w-none text-muted-foreground">
                      <ReactMarkdown
                        components={{
                          h1: ({ children }) => <h1 className="text-2xl font-bold mb-5 mt-8 text-foreground tracking-tight border-b border-border/40 pb-2">{children}</h1>,
                          h2: ({ children }) => <h2 className="text-xl font-semibold mb-4 mt-6 text-foreground">{children}</h2>,
                          h3: ({ children }) => <h3 className="text-base font-semibold mb-2 mt-5 text-foreground uppercase tracking-wider">{children}</h3>,
                          ul: ({ children }) => <ul className="list-disc ml-5 space-y-2 my-4 marker:text-primary/60">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal ml-5 space-y-2 my-4 marker:text-primary/60">{children}</ol>,
                          li: ({ children }) => <li className="pl-1 leading-relaxed">{children}</li>,
                          p: ({ children }) => <p className="mb-4 leading-relaxed">{children}</p>,
                          strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
                        }}
                      >
                        {personaData.content}
                      </ReactMarkdown>
                    </div>
                  </CardContent>
                </Card>
              );
            }

            if (isCurrentlyGenerating) {
              return (
                <Card key={idx} className="overflow-hidden border-primary/40 ring-1 ring-primary/20 shadow-md bg-card transition-all duration-300">
                  <CardHeader className="bg-primary/5 py-4 px-6 border-b border-primary/10">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold text-base shadow-sm shrink-0">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                      <CardTitle className="text-xl font-semibold text-primary tracking-tight">Drafting Persona {personaNum}...</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-6 md:p-8 space-y-5">
                    <Skeleton className="h-5 w-full bg-muted/60" />
                    <Skeleton className="h-5 w-[90%] bg-muted/60" />
                    <Skeleton className="h-5 w-[95%] bg-muted/60" />
                    <div className="pt-6 space-y-3">
                      <Skeleton className="h-5 w-1/4 bg-muted/60" />
                      <Skeleton className="h-5 w-2/3 bg-muted/60" />
                      <Skeleton className="h-5 w-3/4 bg-muted/60" />
                    </div>
                  </CardContent>
                </Card>
              );
            }

            if (isWaiting) {
               return (
                <Card key={idx} className="overflow-hidden border-border/40 shadow-none bg-muted/10 opacity-60 transition-all duration-300">
                  <CardHeader className="py-4 px-6 border-b border-border/20">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-bold text-base shrink-0">
                        {personaNum}
                      </div>
                      <CardTitle className="text-lg font-medium text-muted-foreground tracking-tight">Waiting...</CardTitle>
                    </div>
                  </CardHeader>
                </Card>
               )
            }

            return null;
          })}
        </div>
      </div>
    );
  };

  const renderLibrary = () => {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-border/40 gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground">Saved Personas</h2>
            <p className="text-sm text-muted-foreground mt-1">Access your previously generated buyer intelligence.</p>
          </div>
        </div>
        
        {isLoadingProjects ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full rounded-xl bg-muted/60" />
            <Skeleton className="h-24 w-full rounded-xl bg-muted/60" />
            <Skeleton className="h-24 w-full rounded-xl bg-muted/60" />
          </div>
        ) : !hasSavedProjects ? (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center rounded-2xl border border-dashed border-border/80 bg-muted/20">
            <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center mb-6 text-muted-foreground">
              <FileText className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-semibold mb-2 text-foreground">No saved personas yet</h3>
            <p className="text-muted-foreground max-w-sm mb-8 text-sm leading-relaxed">
              Generated personas will automatically be saved here for future reference.
            </p>
            <Button variant="outline" onClick={() => setActiveTab("workspace")} className="bg-background shadow-sm font-medium">
              Go to Generator
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 pb-12">
            {savedProjects.map((project) => (
              <div
                key={project.id}
                className={cn(
                  "group flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-xl border transition-all duration-200",
                  viewingProject === project.id 
                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20" 
                    : "border-border/60 bg-card hover:border-primary/40 hover:shadow-md"
                )}
              >
                <div className="flex-1 min-w-0 mb-4 sm:mb-0">
                  <div className="flex items-center gap-3 mb-1.5">
                    <h3 className="text-lg font-semibold text-foreground truncate tracking-tight">
                      {project.industry}
                    </h3>
                    {viewingProject === project.id && (
                       <Badge variant="secondary" className="bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold border-primary/10">
                         Active
                       </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground truncate mb-3">
                    {project.product_service || "No product specified"}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
                    <span className="flex items-center gap-1.5 bg-muted/60 px-2.5 py-1 rounded-md">
                      <Target className="h-3.5 w-3.5" /> {project.price_point}
                    </span>
                    {project.target_market && (
                      <span className="flex items-center gap-1.5 bg-muted/60 px-2.5 py-1 rounded-md truncate max-w-[200px]">
                        <Users className="h-3.5 w-3.5" /> {project.target_market}
                      </span>
                    )}
                    <span className="flex items-center gap-1.5 bg-muted/60 px-2.5 py-1 rounded-md">
                      <Clock className="h-3.5 w-3.5" /> {new Date(project.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                </div>
                
                <div className="flex items-center gap-3 sm:ml-6 sm:flex-shrink-0">
                  <Button
                    variant={viewingProject === project.id ? "default" : "secondary"}
                    size="sm"
                    className="h-9 px-4 shadow-sm font-medium"
                    onClick={() => handleViewProject(project)}
                  >
                    <Eye className="h-4 w-4 mr-2" />
                    {viewingProject === project.id ? "Viewing" : "View"}
                  </Button>
                  
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="icon" className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10 hover:border-destructive/20 border-border/60">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent className="v2-theme border-border/60">
                      <AlertDialogHeader>
                        <AlertDialogTitle className="text-foreground">Delete Persona Project</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete the personas for <strong className="text-foreground">{project.industry}</strong>? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel className="bg-background">Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => handleDelete(project.id)} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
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
      </div>
    );
  };

  return (
    <div className={`v2-theme ${isDark ? "dark" : ""} min-h-[100dvh] bg-background font-sans text-foreground selection:bg-primary/20 flex flex-col antialiased`}>
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 backdrop-blur-md px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary border border-primary/20 shadow-sm">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] text-foreground leading-tight">Persona Generator</h1>
              <p className="text-xs text-muted-foreground font-medium">AI-driven buyer intelligence</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsDark((d) => !d)}
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 py-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* LEFT COL: Configuration */}
          <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-28" ref={generatorRef}>
            <Card className="border-border/60 shadow-sm bg-card/50 backdrop-blur-sm overflow-hidden">
              <div className="bg-muted/30 px-5 py-4 border-b border-border/40">
                <h2 className="text-sm font-semibold tracking-wide flex items-center gap-2 text-foreground">
                  <LayoutDashboard className="h-4 w-4 text-primary" />
                  Configuration
                </h2>
              </div>
              <CardContent className="p-5 sm:p-6 space-y-6">
                <div className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="industry" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Briefcase className="h-3.5 w-3.5" /> Industry <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="industry"
                      value={formData.industry}
                      onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
                      placeholder="e.g., B2B SaaS, Real Estate"
                      disabled={isGenerating}
                      className="bg-background shadow-sm h-10 transition-colors focus-visible:ring-primary/30"
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="productService" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5" /> Product/Service <span className="text-destructive">*</span>
                    </Label>
                    <Textarea
                      id="productService"
                      value={formData.productService}
                      onChange={(e) => setFormData({ ...formData, productService: e.target.value })}
                      placeholder="What do you sell and what are the main benefits?"
                      rows={3}
                      disabled={isGenerating}
                      className="bg-background shadow-sm resize-none transition-colors focus-visible:ring-primary/30"
                    />
                  </div>

                  <div className="space-y-3 pt-1">
                    <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Price Point <span className="text-destructive">*</span>
                    </Label>
                    <RadioGroup
                      value={formData.pricePoint}
                      onValueChange={(value) => setFormData({ ...formData, pricePoint: value })}
                      className="grid grid-cols-3 gap-2"
                      disabled={isGenerating}
                    >
                      {["Budget", "Mid-Market", "Premium"].map((tier) => (
                        <div key={tier}>
                          <RadioGroupItem value={tier} id={`price-${tier}`} className="peer sr-only" />
                          <Label
                            htmlFor={`price-${tier}`}
                            className="flex items-center justify-center rounded-md border border-border/60 bg-background px-2 py-2.5 text-[13px] font-medium hover:bg-muted/60 hover:border-primary/40 peer-data-[state=checked]:border-primary peer-data-[state=checked]:bg-primary/5 peer-data-[state=checked]:text-primary cursor-pointer transition-all shadow-sm text-center"
                          >
                            {tier}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>
                </div>

                <div className="pt-5 border-t border-border/40 space-y-5">
                  <div className="flex items-center gap-2 mb-1">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-sm font-semibold text-foreground tracking-tight">Market Context <span className="text-xs text-muted-foreground font-normal">(Optional)</span></h3>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="targetMarket" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Target Market
                    </Label>
                    <Input
                      id="targetMarket"
                      value={formData.targetMarket}
                      onChange={(e) => setFormData({ ...formData, targetMarket: e.target.value })}
                      placeholder="e.g., Enterprise CMOs"
                      disabled={isGenerating}
                      className="bg-background shadow-sm h-10 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="currentInsights" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5" /> Customer Insights
                    </Label>
                    <Textarea
                      id="currentInsights"
                      value={formData.currentInsights}
                      onChange={(e) => setFormData({ ...formData, currentInsights: e.target.value })}
                      placeholder="Demographics, pain points, or feedback..."
                      rows={2}
                      disabled={isGenerating}
                      className="bg-background shadow-sm resize-none text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="geoFocus" className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Geographic Focus
                    </Label>
                    <Input
                      id="geoFocus"
                      value={formData.geoFocus}
                      onChange={(e) => setFormData({ ...formData, geoFocus: e.target.value })}
                      placeholder="e.g., North America, Urban"
                      disabled={isGenerating}
                      className="bg-background shadow-sm h-10 text-sm"
                    />
                  </div>
                </div>
                
                <div className="pt-3">
                  <Button
                    onClick={handleGenerate}
                    disabled={isGenerating}
                    className="w-full h-11 text-[15px] font-semibold shadow-sm transition-all group"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        {currentPersona > 0 ? `Drafting Persona ${currentPersona} of 3...` : 'Analyzing Data...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate Personas
                      </>
                    )}
                  </Button>
                  
                  {isGenerating && currentPersona > 0 && (
                    <div className="mt-3 flex items-center justify-center text-[11px] text-muted-foreground uppercase tracking-wider font-medium">
                      <Clock className="mr-1.5 h-3.5 w-3.5 animate-pulse" />
                      <span>Usually takes ~1-2 min per persona</span>
                    </div>
                  )}

                  {!isGenerating && generatedPersonas && (
                    <Button
                      onClick={handleStartOver}
                      variant="outline"
                      className="w-full mt-3 bg-background hover:bg-muted h-10 shadow-sm"
                    >
                      <RotateCcw className="mr-2 h-4 w-4 text-muted-foreground" />
                      Start Over
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* RIGHT COL: Workspace / Library */}
          <div className="lg:col-span-8 flex flex-col h-full min-h-[600px]">
            {/* Tab Navigation */}
            <div className="flex items-center gap-8 pb-3 border-b border-border/40 mb-8">
              <Button
                variant="ghost"
                className={cn(
                  "h-auto px-0 py-0 rounded-none text-sm font-semibold pb-3 border-b-2 transition-all relative top-[3px] hover:bg-transparent", 
                  activeTab === "workspace" 
                    ? "border-primary text-primary" 
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
                onClick={() => setActiveTab("workspace")}
              >
                Workspace
              </Button>
              <Button
                variant="ghost"
                className={cn(
                  "h-auto px-0 py-0 rounded-none text-sm font-semibold pb-3 border-b-2 transition-all relative top-[3px] flex items-center gap-2 hover:bg-transparent", 
                  activeTab === "library" 
                    ? "border-primary text-primary" 
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
                )}
                onClick={() => setActiveTab("library")}
              >
                Library
                {savedProjects && savedProjects.length > 0 && (
                  <span className={cn(
                    "px-1.5 py-0.5 rounded-md text-[10px] leading-none font-bold transition-colors", 
                    activeTab === "library" 
                      ? "bg-primary/10 text-primary" 
                      : "bg-muted text-muted-foreground"
                  )}>
                    {savedProjects.length}
                  </span>
                )}
              </Button>
            </div>

            {/* Content Area */}
            <div className="flex-1">
              {activeTab === "workspace" ? renderWorkspace() : renderLibrary()}
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
