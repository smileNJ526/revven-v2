import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mail, Plus, Database, Settings2, PenTool, ChevronRight, CheckCircle2, Wand2, ArrowLeft, Moon, Sun } from "lucide-react";
import { ProjectSelector } from "@/components/v2/email-generator/ProjectSelector";
import { ProjectModal } from "@/components/v2/email-generator/ProjectModal";
import { EmailDisplay } from "@/components/v2/email-generator/EmailDisplay";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { KBSelector } from "@/components/kb/KBSelector";
import { Link } from "react-router";

import "@/styles/v2-theme.css";

export interface EmailProject {
  id: string;
  projectName: string;
  
  // Core Information
  emailType: "cold_outreach" | "nurture" | "sales" | "promotional" | "newsletter" | 
             "educational" | "re_engagement" | "abandoned_cart" | "follow_up" | 
             "welcome" | "launch" | "testimonial_request" | "webinar_invite";
  businessName: string;
  productService: string;
  targetAudience: string;
  
  // Objective & Goals
  primaryGoal: "click" | "reply" | "purchase" | "book_call" | "download" | "register" | "educate" | "build_trust";
  secondaryGoal?: string;
  
  // Copywriting Framework
  framework: "auto" | "AIDA" | "PAS" | "FAB" | "Before-After-Bridge" | "4Ps" | "Story" | 
             "QUEST" | "PASTOR" | "Star-Story-Solution" | "Custom";
  
  // Message Details
  mainBenefit: string;
  painPoints: string;
  uniqueValue: string;
  proofElements?: string;
  callToAction: string;
  urgencyElement?: string;
  
  // Personalization
  recipientName?: string;
  companyName?: string;
  recentActivity?: string;
  personalTrigger?: string;
  
  // Tone & Style
  tone: "Professional" | "Conversational" | "Friendly" | "Authoritative" | 
        "Empathetic" | "Urgent" | "Educational" | "Playful";
  formalityLevel: number; // 1-10
  emotionalIntensity: number; // 1-10
  
  // Advanced Settings
  subjectLineStyle: "Curiosity" | "Benefit" | "Question" | "Personalized" | 
                    "Urgency" | "Social_Proof" | "Number" | "Controversial";
  subjectLineVariants: number; // 3, 5, or 10
  emailLength: "Short (100-150 words)" | "Medium (150-300 words)" | "Long (300-500 words)";
  includePS: boolean;
  includeTestimonial: boolean;
  
  // Psychological Triggers
  triggers: string[]; // ["scarcity", "social_proof", "authority", "reciprocity", "consistency", "liking"]
  
  // A/B Testing
  generateVariants: boolean;
  variantCount: number; // 2, 3, or 5
  
  // Brand Voice (optional)
  brandVoiceId?: string;
  
  // Generated Content
  generatedEmails?: {
    subject: string;
    preview: string;
    body: string;
    ps?: string;
    variant: string;
  }[];
  
  createdAt: string;
  updatedAt: string;
}

const FontInjector = () => (
  <style dangerouslySetInnerHTML={{__html: `
    @import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@100..900&family=Outfit:wght@100..900&display=swap');
  `}} />
);

const EmailGenerator = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<EmailProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<EmailProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);
  const [editingProject, setEditingProject] = useState<EmailProject | null>(null);
  const [generatedEmails, setGeneratedEmails] = useState<any[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationStage, setGenerationStage] = useState("");
  const [brandVoices, setBrandVoices] = useState<any[]>([]);
  const [selectedKbId, setSelectedKbId] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      loadProjects();
      loadBrandVoices();
    }
  }, [user]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const projectId = params.get("project");
    if (projectId && projects.length > 0) {
      const project = projects.find(p => p.id === projectId);
      if (project) {
        setSelectedProject(project);
        if (project.generatedEmails) {
          setGeneratedEmails(project.generatedEmails);
        }
      }
    }
  }, [projects]);

  const loadProjects = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("email_projects")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading projects:", error);
      return;
    }

    if (data) {
      const mappedProjects: EmailProject[] = data.map((p) => ({
        id: p.id,
        projectName: p.project_name,
        emailType: p.email_type as EmailProject['emailType'],
        businessName: p.business_name,
        productService: p.product_service,
        targetAudience: p.target_audience,
        primaryGoal: p.primary_goal as EmailProject['primaryGoal'],
        secondaryGoal: p.secondary_goal || "",
        framework: p.framework as EmailProject['framework'],
        mainBenefit: p.main_benefit,
        painPoints: p.pain_points,
        uniqueValue: p.unique_value,
        proofElements: p.proof_elements || "",
        callToAction: p.call_to_action,
        urgencyElement: p.urgency_element || "",
        recipientName: p.recipient_name || "",
        companyName: p.company_name || "",
        recentActivity: p.recent_activity || "",
        personalTrigger: p.personal_trigger || "",
        tone: p.tone as EmailProject['tone'],
        formalityLevel: p.formality_level,
        emotionalIntensity: p.emotional_intensity,
        subjectLineStyle: p.subject_line_style as EmailProject['subjectLineStyle'],
        subjectLineVariants: p.subject_line_variants,
        emailLength: p.email_length as EmailProject['emailLength'],
        includePS: p.include_ps,
        includeTestimonial: p.include_testimonial,
        triggers: p.triggers || [],
        generateVariants: p.generate_variants,
        variantCount: p.variant_count,
        brandVoiceId: p.brand_voice_id,
        generatedEmails: p.generated_emails as any,
        createdAt: p.created_at,
        updatedAt: p.updated_at,
      }));
      setProjects(mappedProjects);
      if (mappedProjects.length > 0 && !selectedProject) {
        setSelectedProject(mappedProjects[0]);
        if (data[0].generated_emails && Array.isArray(data[0].generated_emails)) {
          setGeneratedEmails(data[0].generated_emails as any[]);
        }
      }
    }
  };

  const loadBrandVoices = async () => {
    if (!user) return;

    const { data, error } = await supabase
      .from("brand_voices")
      .select("id, name, completion_percentage")
      .eq("user_id", user.id)
      .eq("completion_percentage", 100)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error loading brand voices:", error);
      return;
    }

    setBrandVoices(data || []);
  };

  const handleSaveProject = async (project: Omit<EmailProject, "id" | "createdAt" | "updatedAt">) => {
    if (!user) return;

    // Helper function to convert empty strings to null
    const sanitizeValue = (value: any) => {
      if (typeof value === 'string' && value.trim() === '') return null;
      return value;
    };

    if (editingProject) {
      const { error } = await supabase
        .from("email_projects")
        .update({
          project_name: project.projectName,
          email_type: project.emailType,
          business_name: project.businessName,
          product_service: project.productService,
          target_audience: project.targetAudience,
          primary_goal: project.primaryGoal,
          secondary_goal: sanitizeValue(project.secondaryGoal),
          framework: project.framework,
          main_benefit: project.mainBenefit,
          pain_points: project.painPoints,
          unique_value: project.uniqueValue,
          proof_elements: sanitizeValue(project.proofElements),
          call_to_action: project.callToAction,
          urgency_element: sanitizeValue(project.urgencyElement),
          recipient_name: sanitizeValue(project.recipientName),
          company_name: sanitizeValue(project.companyName),
          recent_activity: sanitizeValue(project.recentActivity),
          personal_trigger: sanitizeValue(project.personalTrigger),
          tone: project.tone,
          formality_level: project.formalityLevel,
          emotional_intensity: project.emotionalIntensity,
          subject_line_style: project.subjectLineStyle,
          subject_line_variants: project.subjectLineVariants,
          email_length: project.emailLength,
          include_ps: project.includePS,
          include_testimonial: project.includeTestimonial,
          triggers: project.triggers,
          generate_variants: project.generateVariants,
          variant_count: project.variantCount,
          brand_voice_id: project.brandVoiceId,
          updated_at: new Date().toISOString(),
        })
        .eq("id", editingProject.id);

      if (error) {
        toast({ title: "Error updating project", variant: "destructive" });
        return;
      }

      toast({ title: "Project updated successfully" });
      setIsModalOpen(false);
      setEditingProject(null);
    } else {
      const { data, error } = await supabase
        .from("email_projects")
        .insert({
          user_id: user.id,
          project_name: project.projectName,
          email_type: project.emailType,
          business_name: project.businessName,
          product_service: project.productService,
          target_audience: project.targetAudience,
          primary_goal: project.primaryGoal,
          secondary_goal: sanitizeValue(project.secondaryGoal),
          framework: project.framework,
          main_benefit: project.mainBenefit,
          pain_points: project.painPoints,
          unique_value: project.uniqueValue,
          proof_elements: sanitizeValue(project.proofElements),
          call_to_action: project.callToAction,
          urgency_element: sanitizeValue(project.urgencyElement),
          recipient_name: sanitizeValue(project.recipientName),
          company_name: sanitizeValue(project.companyName),
          recent_activity: sanitizeValue(project.recentActivity),
          personal_trigger: sanitizeValue(project.personalTrigger),
          tone: project.tone,
          formality_level: project.formalityLevel,
          emotional_intensity: project.emotionalIntensity,
          subject_line_style: project.subjectLineStyle,
          subject_line_variants: project.subjectLineVariants,
          email_length: project.emailLength,
          include_ps: project.includePS,
          include_testimonial: project.includeTestimonial,
          triggers: project.triggers,
          generate_variants: project.generateVariants,
          variant_count: project.variantCount,
          brand_voice_id: project.brandVoiceId,
        })
        .select()
        .single();

      if (error) {
        toast({ title: "Error saving project", variant: "destructive" });
        return;
      }

      toast({ title: "Project created! Continue filling details or close to generate." });
      
      await loadProjects();
      
      if (data) {
        const newProject: EmailProject = {
          id: data.id,
          projectName: data.project_name,
          emailType: data.email_type as EmailProject['emailType'],
          businessName: data.business_name,
          productService: data.product_service,
          targetAudience: data.target_audience,
          primaryGoal: data.primary_goal as EmailProject['primaryGoal'],
          secondaryGoal: data.secondary_goal || "",
          framework: data.framework as EmailProject['framework'],
          mainBenefit: data.main_benefit,
          painPoints: data.pain_points,
          uniqueValue: data.unique_value,
          proofElements: data.proof_elements || "",
          callToAction: data.call_to_action,
          urgencyElement: data.urgency_element || "",
          recipientName: data.recipient_name || "",
          companyName: data.company_name || "",
          recentActivity: data.recent_activity || "",
          personalTrigger: data.personal_trigger || "",
          tone: data.tone as EmailProject['tone'],
          formalityLevel: data.formality_level,
          emotionalIntensity: data.emotional_intensity,
          subjectLineStyle: data.subject_line_style as EmailProject['subjectLineStyle'],
          subjectLineVariants: data.subject_line_variants,
          emailLength: data.email_length as EmailProject['emailLength'],
          includePS: data.include_ps,
          includeTestimonial: data.include_testimonial,
          triggers: data.triggers || [],
          generateVariants: data.generate_variants,
          variantCount: data.variant_count,
          brandVoiceId: data.brand_voice_id,
          generatedEmails: data.generated_emails as any,
          createdAt: data.created_at,
          updatedAt: data.updated_at,
        };
        setSelectedProject(newProject);
        setEditingProject(newProject);
        return;
      }
    }

    await loadProjects();
    setIsModalOpen(false);
    setEditingProject(null);
  };

  const handleDeleteProject = async (projectId: string) => {
    const { error } = await supabase
      .from("email_projects")
      .delete()
      .eq("id", projectId);

    if (error) {
      toast({ title: "Error deleting project", variant: "destructive" });
      return;
    }

    if (selectedProject?.id === projectId) {
      setSelectedProject(null);
      setGeneratedEmails([]);
    }
    
    await loadProjects();
    toast({ title: "Project deleted" });
  };

  const handleGenerateEmail = async () => {
    if (!selectedProject) return;

    setIsGenerating(true);
    setGeneratedEmails([]);
    
    const stages = [
      "Analyzing Target Audience Psychology",
      "Researching Pain Points & Desires",
      "Crafting Subject Lines",
      "Writing Opening Hook",
      "Building Value Proposition",
      "Developing Proof Elements",
      "Creating Emotional Connection",
      "Optimizing Call-to-Action",
      "Adding Psychological Triggers",
      "Generating Variants",
      "Polishing & Perfecting"
    ];

    let stageIndex = 0;
    const progressInterval = setInterval(() => {
      stageIndex = (stageIndex + 1) % stages.length;
      setGenerationStage(stages[stageIndex]);
      setGenerationProgress((prev) => Math.min(prev + 8, 95));
    }, 5000);

    try {
      let brandVoiceData = null;
      if (selectedProject.brandVoiceId) {
        const { data: bvData, error: bvError } = await supabase
          .from("brand_voices")
          .select("*")
          .eq("id", selectedProject.brandVoiceId)
          .single();

        if (!bvError && bvData) {
          const { data: responses, error: respError } = await supabase
            .from("brand_voice_responses")
            .select("*")
            .eq("brand_voice_id", selectedProject.brandVoiceId);

          if (!respError && responses) {
            const organizedData: any = {
              productDetails: '',
              audienceInsights: '',
              storyCredibility: '',
              proofResults: '',
              stylePreferences: '',
              positioning: ''
            };

            responses.forEach(r => {
              const module = r.question_text.includes("Product") || r.question_text.includes("Offer") ? 'productDetails' :
                            r.question_text.includes("Audience") || r.question_text.includes("customer") ? 'audienceInsights' :
                            r.question_text.includes("story") || r.question_text.includes("journey") ? 'storyCredibility' :
                            r.question_text.includes("proof") || r.question_text.includes("results") || r.question_text.includes("testimonial") ? 'proofResults' :
                            r.question_text.includes("style") || r.question_text.includes("tone") ? 'stylePreferences' :
                            r.question_text.includes("competitor") || r.question_text.includes("position") ? 'positioning' : 
                            'productDetails';
              
              organizedData[module] += `\nQ: ${r.question_text}\nA: ${r.response_text}\n`;
            });

            brandVoiceData = organizedData;
          }
        }
      }

      const { data, error } = await supabase.functions.invoke('generate-email', {
        body: { 
          project: selectedProject,
          brandVoice: brandVoiceData,
          kbId: selectedKbId
        }
      });

      clearInterval(progressInterval);
      setGenerationProgress(100);

      if (error) throw error;

      if (data?.emails) {
        setGeneratedEmails(data.emails);
        
        if (selectedProject) {
          await supabase
            .from("email_projects")
            .update({ generated_emails: data.emails })
            .eq("id", selectedProject.id);
        }
        
        toast({ 
          title: "Emails ready!", 
          description: `Generated ${data.emails.length} high-converting email${data.emails.length > 1 ? 's' : ''}`
        });
      } else {
        throw new Error("No email data received");
      }
    } catch (error: any) {
      clearInterval(progressInterval);
      console.error("Email generation error:", error);
      const description =
        (error?.context?.error) ||
        error?.message ||
        "Please try again in a moment. If this keeps happening, check that every required project field is filled in.";
      toast({
        title: "Unable to generate email",
        description,
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
      setGenerationProgress(0);
      setGenerationStage("");
    }
  };


  const handleRefineEmail = async (emailIndex: number, refinementPrompt: string) => {
    if (!generatedEmails[emailIndex]) return;

    setIsGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-email', {
        body: {
          project: selectedProject,
          existingEmail: generatedEmails[emailIndex],
          refinement: refinementPrompt,
          emailIndex
        }
      });

      if (error) throw error;

      if (data?.email) {
        const updatedEmails = [...generatedEmails];
        updatedEmails[emailIndex] = data.email;
        setGeneratedEmails(updatedEmails);
        toast({ title: "Email refined!" });
      }
    } catch (error) {
      console.error("Refinement error:", error);
      toast({
        title: "Unable to refine email",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className={`v2-theme ${isDark ? "dark" : ""} min-h-screen bg-background text-foreground font-sans flex flex-col relative selection:bg-primary/20`}>
      <FontInjector />
      
      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="container mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Mail className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Email Generator</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-1 justify-end max-w-md">
            {projects.length > 0 && (
              <div className="flex-1 hidden md:block">
                <ProjectSelector
                  projects={projects}
                  selectedProject={selectedProject}
                  onSelectProject={setSelectedProject}
                  onEditProject={(project) => {
                    setEditingProject(project);
                    setIsModalOpen(true);
                  }}
                  onDeleteProject={handleDeleteProject}
                />
              </div>
            )}
            <Button onClick={() => setIsModalOpen(true)} size="sm" className="shrink-0 rounded-full px-4 font-medium shadow-sm">
              <Plus className="mr-1.5 h-4 w-4" />
              New Project
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setIsDark((d) => !d)}
              className="shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {/* Mobile Selector */}
        {projects.length > 0 && (
          <div className="md:hidden border-t border-border/40 p-3 bg-background">
            <ProjectSelector
              projects={projects}
              selectedProject={selectedProject}
              onSelectProject={setSelectedProject}
              onEditProject={(project) => {
                setEditingProject(project);
                setIsModalOpen(true);
              }}
              onDeleteProject={handleDeleteProject}
            />
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 container mx-auto px-4 md:px-6 py-8">
        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 px-4 text-center max-w-lg mx-auto animate-in fade-in zoom-in-95 duration-500">
            <div className="h-20 w-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6 shadow-sm border border-primary/20">
              <Mail className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-3 tracking-tight">No email projects yet</h2>
            <p className="text-muted-foreground mb-8 text-sm leading-relaxed">
              Create high-converting emails using proven copywriting frameworks and psychological triggers. Start by setting up your first campaign context.
            </p>
            <Button onClick={() => setIsModalOpen(true)} size="lg" className="rounded-full px-8 shadow-sm text-sm">
              <Plus className="mr-2 h-4 w-4" />
              Create Your First Project
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: Config */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-6 animate-in slide-in-from-left-4 duration-500">
              {selectedProject && (
                <>
                  <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-5">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold flex items-center gap-2 text-sm">
                        <Settings2 className="h-4 w-4 text-primary" />
                        Project Context
                      </h3>
                      <Button variant="ghost" size="sm" className="h-7 px-2.5 text-xs font-medium bg-secondary/50 hover:bg-secondary" onClick={() => {
                        setEditingProject(selectedProject);
                        setIsModalOpen(true);
                      }}>
                        Edit Settings
                      </Button>
                    </div>
                    
                    <div className="space-y-4 pt-1">
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Email Type</p>
                        <p className="text-sm font-medium capitalize text-foreground">{selectedProject.emailType.replace(/_/g, ' ')}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Framework</p>
                          <p className="text-sm font-medium text-foreground">{selectedProject.framework}</p>
                        </div>
                        <div>
                          <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Primary Goal</p>
                          <p className="text-sm font-medium capitalize text-foreground">{selectedProject.primaryGoal.replace(/_/g, ' ')}</p>
                        </div>
                      </div>
                      <div>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1 font-bold">Tone</p>
                        <p className="text-sm font-medium text-foreground">{selectedProject.tone}</p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-border/60 bg-card p-5 shadow-sm space-y-5">
                    <h3 className="font-semibold flex items-center gap-2 text-sm">
                      <Database className="h-4 w-4 text-primary" />
                      Generation Settings
                    </h3>
                    
                    <div className="space-y-4 pt-1">
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-foreground">Knowledge Base</label>
                        <KBSelector selectedKbId={selectedKbId} onSelect={setSelectedKbId} className="w-full" contentClassName="v2-theme" />
                      </div>

                      {selectedProject.brandVoiceId && (
                        <div className="flex items-center justify-between rounded-lg bg-secondary/40 p-3 border border-border/40">
                          <span className="text-xs font-semibold text-foreground">Brand Voice</span>
                          <span className="text-[11px] font-bold tracking-wide uppercase text-primary flex items-center gap-1.5">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Active
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl bg-card border border-border/60 p-5 shadow-sm">
                    {isGenerating ? (
                      <div className="space-y-4">
                        <div className="flex justify-between text-sm font-medium">
                          <span className="text-muted-foreground">Crafting drafts...</span>
                          <span className="text-primary">{Math.round(generationProgress)}%</span>
                        </div>
                        <Progress value={generationProgress} className="h-2" />
                        <p className="text-xs text-center text-muted-foreground animate-pulse font-medium">
                          {generationStage || "Analyzing context..."}
                        </p>
                      </div>
                    ) : (
                      <Button onClick={handleGenerateEmail} className="w-full h-11 text-sm font-semibold shadow-sm transition-all" size="lg">
                        <Wand2 className="mr-2 h-4 w-4" />
                        Generate Emails
                      </Button>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Desk */}
            <div className="lg:col-span-8 min-h-[500px] animate-in slide-in-from-right-4 duration-500">
              {selectedProject && generatedEmails.length === 0 && !isGenerating && (
                <div className="flex flex-col items-center justify-center h-full min-h-[500px] text-center border-2 border-dashed border-border/60 rounded-2xl bg-secondary/10 px-6">
                  <div className="h-16 w-16 rounded-2xl bg-secondary flex items-center justify-center mb-6 shadow-sm border border-border/50">
                    <PenTool className="h-8 w-8 text-muted-foreground" />
                  </div>
                  <h2 className="text-xl font-semibold mb-2">Ready to write</h2>
                  <p className="text-muted-foreground max-w-md text-sm leading-relaxed">
                    Your project is configured and ready. Click generate to have AI write high-converting emails using the <span className="font-medium text-foreground">{selectedProject.framework}</span> framework.
                  </p>
                </div>
              )}

              {isGenerating && generatedEmails.length === 0 && (
                <div className="space-y-6 animate-pulse">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-2">
                    <div className="space-y-2 w-full">
                      <div className="h-8 w-48 bg-muted/60 rounded-md" />
                      <div className="h-4 w-32 bg-muted/40 rounded-md" />
                    </div>
                    <div className="h-9 w-32 bg-muted/60 rounded-md shrink-0" />
                  </div>
                  <div className="h-12 w-full bg-muted/60 rounded-lg" />
                  <div className="space-y-4">
                    <div className="h-32 bg-muted/60 rounded-xl" />
                    <div className="h-64 bg-muted/60 rounded-xl" />
                  </div>
                </div>
              )}

              {generatedEmails.length > 0 && (
                <EmailDisplay
                  emails={generatedEmails}
                  project={selectedProject!}
                  onRegenerate={handleGenerateEmail}
                  onRefine={handleRefineEmail}
                  isGenerating={isGenerating}
                />
              )}
            </div>
          </div>
        )}
      </main>

      <ProjectModal
        open={isModalOpen}
        onOpenChange={setIsModalOpen}
        onSave={handleSaveProject}
        editingProject={editingProject}
        brandVoices={brandVoices}
      />
    </div>
  );
};

export default EmailGenerator;
