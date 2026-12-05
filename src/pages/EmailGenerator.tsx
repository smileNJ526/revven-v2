import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Mail, Plus, Database } from "lucide-react";
import { ProjectSelector } from "@/components/email-generator/ProjectSelector";
import { ProjectModal } from "@/components/email-generator/ProjectModal";
import { EmailDisplay } from "@/components/email-generator/EmailDisplay";
import { supabase } from "@/integrations/supabase/client";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { KBSelector } from "@/components/kb/KBSelector";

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

const EmailGenerator = () => {
  const { toast } = useToast();
  const { user } = useAuth();
  const [projects, setProjects] = useState<EmailProject[]>([]);
  const [selectedProject, setSelectedProject] = useState<EmailProject | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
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

      toast({ title: "✓ Project updated successfully" });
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

      toast({ title: "✓ Project created! Continue filling details or close to generate." });
      
      // Reload projects first
      await loadProjects();
      
      // Convert the new project data to EmailProject format and set as editing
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
        // Keep modal open for further editing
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
    toast({ title: "✓ Project deleted" });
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
      // Fetch brand voice data if selected
      let brandVoiceData = null;
      if (selectedProject.brandVoiceId) {
        const { data: bvData, error: bvError } = await supabase
          .from("brand_voices")
          .select("*")
          .eq("id", selectedProject.brandVoiceId)
          .single();

        if (!bvError && bvData) {
          // Fetch all responses for this brand voice
          const { data: responses, error: respError } = await supabase
            .from("brand_voice_responses")
            .select("*")
            .eq("brand_voice_id", selectedProject.brandVoiceId);

          if (!respError && responses) {
            // Organize responses by module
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
        
        // Save the generated emails to database
        if (selectedProject) {
          await supabase
            .from("email_projects")
            .update({ generated_emails: data.emails })
            .eq("id", selectedProject.id);
        }
        
        toast({ 
          title: "✓ Emails ready!", 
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
        toast({ title: "✓ Email refined!" });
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
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Ultimate Email Generator
            </h1>
            <p className="text-muted-foreground">
              AI-Powered Email Copywriting with Advanced Direct Response Frameworks
            </p>
          </div>
          {projects.length > 0 && (
            <Button onClick={() => setIsModalOpen(true)} size="lg">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Button>
          )}
        </div>

        {projects.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
            <Mail className="h-24 w-24 text-muted-foreground mb-6" />
            <h2 className="text-2xl font-semibold mb-2">No email projects yet</h2>
            <p className="text-muted-foreground mb-6 max-w-md">
              Create high-converting emails using proven copywriting frameworks and psychological triggers
            </p>
            <Button onClick={() => setIsModalOpen(true)} size="lg">
              <Plus className="mr-2 h-5 w-5" />
              Create Your First Email Project
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Project Selection Card */}
            <div className="glass-card p-6 border-l-4 border-l-primary">
              <div className="flex items-center gap-2 mb-4">
                <Mail className="h-5 w-5 text-primary" />
                <h3 className="text-lg font-semibold">Select Email Project</h3>
              </div>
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

            {/* Generation Settings Card */}
            {selectedProject && (
              <div className="glass-card p-6 border-l-4 border-l-accent">
                <div className="flex items-center gap-2 mb-4">
                  <Database className="h-5 w-5 text-accent" />
                  <h3 className="text-lg font-semibold">Generation Settings</h3>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm text-muted-foreground mb-2 block">
                      Knowledge Base (Optional)
                    </label>
                    <KBSelector
                      selectedKbId={selectedKbId}
                      onSelect={setSelectedKbId}
                      className="w-full"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Select a knowledge base to include relevant context in your email
                    </p>
                  </div>
                  {selectedProject.brandVoiceId && (
                    <div className="pt-2 border-t border-border">
                      <p className="text-sm text-muted-foreground">
                        Brand Voice: <span className="text-foreground font-medium">Active</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedProject && generatedEmails.length === 0 && (
              <>
                {/* Project Details Card */}
                <div className="glass-card p-6">
                  <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    Project Configuration
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground mb-1">Email Type</p>
                      <p className="font-medium capitalize">{selectedProject.emailType.replace(/_/g, ' ')}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground mb-1">Framework</p>
                      <p className="font-medium">{selectedProject.framework}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground mb-1">Primary Goal</p>
                      <p className="font-medium capitalize">{selectedProject.primaryGoal.replace(/_/g, ' ')}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30">
                      <p className="text-xs text-muted-foreground mb-1">Tone</p>
                      <p className="font-medium">{selectedProject.tone}</p>
                    </div>
                  </div>
                </div>

                {/* Generate Button Card */}
                <div className="glass-card p-6 text-center border-l-4 border-l-secondary">
                  {isGenerating ? (
                    <div className="space-y-4">
                      <Progress value={generationProgress} className="w-full" />
                      <p className="text-center text-foreground font-medium">
                        {generationStage || "Preparing..."}
                      </p>
                      <p className="text-xs text-center text-muted-foreground">
                        Estimated time: ~45-60 seconds
                      </p>
                    </div>
                  ) : (
                    <>
                      <h3 className="text-lg font-semibold mb-2">Ready to Generate</h3>
                      <p className="text-sm text-muted-foreground mb-4">
                        Create high-converting email copy using your project settings
                      </p>
                      <Button onClick={handleGenerateEmail} size="lg" className="w-full sm:w-auto px-8">
                        Generate High-Converting Email
                      </Button>
                    </>
                  )}
                </div>
              </>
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
        )}

        <ProjectModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          onSave={handleSaveProject}
          editingProject={editingProject}
          brandVoices={brandVoices}
        />
      </div>
    </div>
  );
};

export default EmailGenerator;
