import { useState, useEffect } from "react";
import { EmailProject } from "@/pages/EmailGenerator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Sparkles, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { Progress } from "@/components/ui/progress";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Omit<EmailProject, "id" | "createdAt" | "updatedAt">) => void;
  editingProject: EmailProject | null;
  brandVoices: Array<{ id: string; name: string; completion_percentage: number }>;
}

const EMAIL_TYPES = [
  { value: "cold_outreach", label: "Cold Outreach" },
  { value: "nurture", label: "Nurture Sequence" },
  { value: "sales", label: "Sales Email" },
  { value: "promotional", label: "Promotional" },
  { value: "newsletter", label: "Newsletter" },
  { value: "educational", label: "Educational" },
  { value: "re_engagement", label: "Re-engagement" },
  { value: "abandoned_cart", label: "Abandoned Cart" },
  { value: "follow_up", label: "Follow-up" },
  { value: "welcome", label: "Welcome Series" },
  { value: "launch", label: "Product Launch" },
  { value: "testimonial_request", label: "Testimonial Request" },
  { value: "webinar_invite", label: "Webinar Invite" },
];

const FRAMEWORKS = [
  { value: "auto", label: "Auto Pick (AI chooses best framework)" },
  { value: "AIDA", label: "AIDA (Attention, Interest, Desire, Action)" },
  { value: "PAS", label: "PAS (Problem, Agitate, Solution)" },
  { value: "FAB", label: "FAB (Features, Advantages, Benefits)" },
  { value: "Before-After-Bridge", label: "Before-After-Bridge" },
  { value: "4Ps", label: "4Ps (Promise, Picture, Proof, Push)" },
  { value: "Story", label: "Story Formula" },
  { value: "QUEST", label: "QUEST (Qualify, Understand, Educate, Stimulate, Transition)" },
  { value: "PASTOR", label: "PASTOR (Problem, Amplify, Story, Transformation, Offer, Response)" },
  { value: "Star-Story-Solution", label: "Star-Story-Solution" },
  { value: "Custom", label: "Custom Approach" },
];

const PSYCHOLOGICAL_TRIGGERS = [
  { value: "scarcity", label: "Scarcity" },
  { value: "urgency", label: "Urgency" },
  { value: "social_proof", label: "Social Proof" },
  { value: "authority", label: "Authority" },
  { value: "reciprocity", label: "Reciprocity" },
  { value: "consistency", label: "Consistency" },
  { value: "liking", label: "Liking/Similarity" },
  { value: "fomo", label: "FOMO (Fear of Missing Out)" },
  { value: "curiosity", label: "Curiosity Gap" },
  { value: "exclusivity", label: "Exclusivity" },
];

export function ProjectModal({
  open,
  onOpenChange,
  onSave,
  editingProject,
  brandVoices,
}: ProjectModalProps) {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<Partial<EmailProject>>({
    projectName: "",
    emailType: "cold_outreach",
    businessName: "",
    productService: "",
    targetAudience: "",
    primaryGoal: "click",
    framework: "auto",
    mainBenefit: "",
    painPoints: "",
    uniqueValue: "",
    callToAction: "",
    tone: "Professional",
    formalityLevel: 7,
    emotionalIntensity: 7,
    subjectLineStyle: "Benefit",
    subjectLineVariants: 5,
    emailLength: "Medium (150-300 words)",
    includePS: true,
    includeTestimonial: false,
    triggers: [],
    generateVariants: true,
    variantCount: 3,
    brandVoiceId: undefined,
    recipientName: "",
    companyName: "",
    recentActivity: "",
    personalTrigger: "",
    proofElements: "",
    urgencyElement: "",
    secondaryGoal: "",
  });
  const [isResearchingAudience, setIsResearchingAudience] = useState(false);
  const [isResearchingPainPoints, setIsResearchingPainPoints] = useState(false);

  useEffect(() => {
    if (open && editingProject) {
      setFormData(editingProject);
    } else if (open && !editingProject) {
      setCurrentStep(1);
      setFormData({
        projectName: "",
        emailType: "cold_outreach",
        businessName: "",
        productService: "",
        targetAudience: "",
        primaryGoal: "click",
        framework: "auto",
        mainBenefit: "",
        painPoints: "",
        uniqueValue: "",
        callToAction: "",
        tone: "Professional",
        formalityLevel: 7,
        emotionalIntensity: 7,
        subjectLineStyle: "Benefit",
        subjectLineVariants: 5,
        emailLength: "Medium (150-300 words)",
        includePS: true,
        includeTestimonial: false,
        triggers: [],
        generateVariants: true,
        variantCount: 3,
        brandVoiceId: undefined,
        recipientName: "",
        companyName: "",
        recentActivity: "",
        personalTrigger: "",
        proofElements: "",
        urgencyElement: "",
        secondaryGoal: "",
      });
    }
  }, [editingProject, open]);

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        return !!(formData.projectName && formData.emailType && formData.businessName);
      case 2:
        return !!(formData.productService && formData.targetAudience && formData.mainBenefit && 
                 formData.painPoints && formData.uniqueValue && formData.callToAction);
      case 3:
        return !!(formData.framework && formData.tone && formData.primaryGoal);
      case 4:
        return true; // Advanced is optional
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (!validateStep(currentStep)) {
      toast({
        title: "Required Fields Missing",
        description: "Please fill in all required fields before continuing.",
        variant: "destructive",
      });
      return;
    }
    if (currentStep < 4) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) {
      toast({
        title: "Required Fields Missing",
        description: "Please complete all required steps.",
        variant: "destructive",
      });
      return;
    }
    onSave(formData as Omit<EmailProject, "id" | "createdAt" | "updatedAt">);
  };

  const handleResearchAudience = async () => {
    if (!formData.productService?.trim()) {
      toast({
        title: "Product/Service Required",
        description: "Please fill in the Product/Service field before researching target audience.",
        variant: "destructive",
      });
      return;
    }

    setIsResearchingAudience(true);
    try {
      const { data, error } = await supabase.functions.invoke('research-target-audience', {
        body: { productService: formData.productService }
      });

      if (error) throw error;

      setFormData({ ...formData, targetAudience: data.targetAudience });
      toast({
        title: "Research Complete",
        description: "Target audience has been generated based on your product/service.",
      });
    } catch (error) {
      console.error('Error researching audience:', error);
      toast({
        title: "Research Failed",
        description: error instanceof Error ? error.message : "Failed to research target audience. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsResearchingAudience(false);
    }
  };

  const handleResearchPainPoints = async () => {
    if (!formData.productService?.trim()) {
      toast({
        title: "Product/Service Required",
        description: "Please fill in the Product/Service field before researching pain points.",
        variant: "destructive",
      });
      return;
    }

    setIsResearchingPainPoints(true);
    try {
      const { data, error } = await supabase.functions.invoke('research-pain-points', {
        body: { 
          productService: formData.productService,
          targetAudience: formData.targetAudience || undefined
        }
      });

      if (error) throw error;

      setFormData({ ...formData, painPoints: data.painPoints });
      toast({
        title: "Research Complete",
        description: "Pain points have been generated based on your product/service" + (formData.targetAudience ? " and target audience" : "") + ".",
      });
    } catch (error) {
      console.error('Error researching pain points:', error);
      toast({
        title: "Research Failed",
        description: error instanceof Error ? error.message : "Failed to research pain points. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsResearchingPainPoints(false);
    }
  };

  const toggleTrigger = (trigger: string) => {
    const current = formData.triggers || [];
    if (current.includes(trigger)) {
      setFormData({ ...formData, triggers: current.filter(t => t !== trigger) });
    } else {
      setFormData({ ...formData, triggers: [...current, trigger] });
    }
  };

  const progressPercentage = (currentStep / 4) * 100;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingProject ? "Edit Email Project" : "Create Email Project"}
          </DialogTitle>
          <DialogDescription>
            Step {currentStep} of 4 - {
              currentStep === 1 ? "Project Basics" :
              currentStep === 2 ? "Audience & Message" :
              currentStep === 3 ? "Style & Framework" :
              "Advanced Options (Optional)"
            }
          </DialogDescription>
        </DialogHeader>

        {/* Progress Bar */}
        <div className="space-y-2">
          <Progress value={progressPercentage} className="h-2" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span className={currentStep >= 1 ? "text-primary font-medium" : ""}>Basics</span>
            <span className={currentStep >= 2 ? "text-primary font-medium" : ""}>Message</span>
            <span className={currentStep >= 3 ? "text-primary font-medium" : ""}>Style</span>
            <span className={currentStep >= 4 ? "text-primary font-medium" : ""}>Advanced</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Step 1: Basics */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div>
                <Label htmlFor="projectName">Project Name *</Label>
                <Input
                  id="projectName"
                  value={formData.projectName}
                  onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                  placeholder="e.g., Q4 Cold Outreach Campaign"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="emailType">Email Type *</Label>
                <Select
                  value={formData.emailType}
                  onValueChange={(value) => setFormData({ ...formData, emailType: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {EMAIL_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="businessName">Business Name *</Label>
                <Input
                  id="businessName"
                  value={formData.businessName}
                  onChange={(e) => setFormData({ ...formData, businessName: e.target.value })}
                  placeholder="Your business name"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="primaryGoal">Primary Goal *</Label>
                <Select
                  value={formData.primaryGoal}
                  onValueChange={(value) => setFormData({ ...formData, primaryGoal: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="click">Get Click</SelectItem>
                    <SelectItem value="reply">Get Reply</SelectItem>
                    <SelectItem value="purchase">Drive Purchase</SelectItem>
                    <SelectItem value="book_call">Book Call</SelectItem>
                    <SelectItem value="download">Get Download</SelectItem>
                    <SelectItem value="register">Get Registration</SelectItem>
                    <SelectItem value="educate">Educate</SelectItem>
                    <SelectItem value="build_trust">Build Trust</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Step 2: Audience & Message */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div>
                <Label htmlFor="productService">Product/Service *</Label>
                <Input
                  id="productService"
                  value={formData.productService}
                  onChange={(e) => setFormData({ ...formData, productService: e.target.value })}
                  placeholder="What are you selling or promoting?"
                  className="mt-1.5"
                />
              </div>

              <div className="glass-card p-4 border-l-4 border-l-accent">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <Label htmlFor="targetAudience">Target Audience *</Label>
                    <p className="text-xs text-muted-foreground mt-1">Who are you writing to?</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleResearchAudience}
                    disabled={isResearchingAudience || !formData.productService?.trim()}
                  >
                    {isResearchingAudience ? (
                      <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> Researching...</>
                    ) : (
                      <><Sparkles className="w-3 h-3 mr-1.5" /> AI Research</>
                    )}
                  </Button>
                </div>
                <Textarea
                  id="targetAudience"
                  value={formData.targetAudience}
                  onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                  placeholder="e.g., Small business owners aged 30-50 who struggle with marketing"
                  rows={3}
                />
              </div>

              <div className="glass-card p-4 border-l-4 border-l-primary">
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex-1">
                    <Label htmlFor="painPoints">Pain Points *</Label>
                    <p className="text-xs text-muted-foreground mt-1">What problems do they face?</p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleResearchPainPoints}
                    disabled={isResearchingPainPoints || !formData.productService?.trim()}
                  >
                    {isResearchingPainPoints ? (
                      <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> Researching...</>
                    ) : (
                      <><Sparkles className="w-3 h-3 mr-1.5" /> AI Research</>
                    )}
                  </Button>
                </div>
                <Textarea
                  id="painPoints"
                  value={formData.painPoints}
                  onChange={(e) => setFormData({ ...formData, painPoints: e.target.value })}
                  placeholder="e.g., Wasting time on ineffective marketing, feeling overwhelmed by tools"
                  rows={3}
                />
              </div>

              <div>
                <Label htmlFor="mainBenefit">Main Benefit *</Label>
                <Input
                  id="mainBenefit"
                  value={formData.mainBenefit}
                  onChange={(e) => setFormData({ ...formData, mainBenefit: e.target.value })}
                  placeholder="e.g., Save 10 hours per week on marketing tasks"
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="uniqueValue">Unique Value Proposition *</Label>
                <Textarea
                  id="uniqueValue"
                  value={formData.uniqueValue}
                  onChange={(e) => setFormData({ ...formData, uniqueValue: e.target.value })}
                  placeholder="What makes you different from competitors?"
                  rows={2}
                  className="mt-1.5"
                />
              </div>

              <div>
                <Label htmlFor="callToAction">Call to Action *</Label>
                <Input
                  id="callToAction"
                  value={formData.callToAction}
                  onChange={(e) => setFormData({ ...formData, callToAction: e.target.value })}
                  placeholder="e.g., Book a free consultation, Start your trial"
                  className="mt-1.5"
                />
              </div>
            </div>
          )}

          {/* Step 3: Style & Framework */}
          {currentStep === 3 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div>
                <Label htmlFor="framework">Copywriting Framework *</Label>
                <Select
                  value={formData.framework}
                  onValueChange={(value) => setFormData({ ...formData, framework: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FRAMEWORKS.map((fw) => (
                      <SelectItem key={fw.value} value={fw.value}>
                        {fw.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="tone">Tone & Voice *</Label>
                <Select
                  value={formData.tone}
                  onValueChange={(value) => setFormData({ ...formData, tone: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Professional">Professional</SelectItem>
                    <SelectItem value="Conversational">Conversational</SelectItem>
                    <SelectItem value="Friendly">Friendly</SelectItem>
                    <SelectItem value="Authoritative">Authoritative</SelectItem>
                    <SelectItem value="Empathetic">Empathetic</SelectItem>
                    <SelectItem value="Urgent">Urgent</SelectItem>
                    <SelectItem value="Educational">Educational</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="emailLength">Email Length</Label>
                <Select
                  value={formData.emailLength}
                  onValueChange={(value) => setFormData({ ...formData, emailLength: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Short (100-150 words)">Short (100-150 words)</SelectItem>
                    <SelectItem value="Medium (150-300 words)">Medium (150-300 words)</SelectItem>
                    <SelectItem value="Long (300-500 words)">Long (300-500 words)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="subjectLineStyle">Subject Line Style</Label>
                <Select
                  value={formData.subjectLineStyle}
                  onValueChange={(value) => setFormData({ ...formData, subjectLineStyle: value as any })}
                >
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Curiosity">Curiosity</SelectItem>
                    <SelectItem value="Benefit">Benefit-Driven</SelectItem>
                    <SelectItem value="Question">Question</SelectItem>
                    <SelectItem value="Personalized">Personalized</SelectItem>
                    <SelectItem value="Urgency">Urgency</SelectItem>
                    <SelectItem value="Social_Proof">Social Proof</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Formality Level: {formData.formalityLevel}/10</Label>
                <Slider
                  value={[formData.formalityLevel || 7]}
                  onValueChange={(value) => setFormData({ ...formData, formalityLevel: value[0] })}
                  min={1}
                  max={10}
                  step={1}
                  className="mt-2"
                />
                <p className="text-xs text-muted-foreground">
                  1 = Very casual, 10 = Very formal
                </p>
              </div>

              <div className="space-y-2">
                <Label>Emotional Intensity: {formData.emotionalIntensity}/10</Label>
                <Slider
                  value={[formData.emotionalIntensity || 7]}
                  onValueChange={(value) => setFormData({ ...formData, emotionalIntensity: value[0] })}
                  min={1}
                  max={10}
                  step={1}
                  className="mt-2"
                />
                <p className="text-xs text-muted-foreground">
                  1 = Very subtle, 10 = Highly emotional
                </p>
              </div>
            </div>
          )}

          {/* Step 4: Advanced Options */}
          {currentStep === 4 && (
            <div className="space-y-4 animate-in fade-in duration-300">
              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                <div className="space-y-0.5">
                  <Label htmlFor="includePS">Include P.S. Section</Label>
                  <p className="text-xs text-muted-foreground">Add a postscript at the end</p>
                </div>
                <Switch
                  id="includePS"
                  checked={formData.includePS}
                  onCheckedChange={(checked) => setFormData({ ...formData, includePS: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                <div className="space-y-0.5">
                  <Label htmlFor="includeTestimonial">Include Testimonial</Label>
                  <p className="text-xs text-muted-foreground">Add social proof element</p>
                </div>
                <Switch
                  id="includeTestimonial"
                  checked={formData.includeTestimonial}
                  onCheckedChange={(checked) => setFormData({ ...formData, includeTestimonial: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 rounded-lg bg-muted/30">
                <div className="space-y-0.5">
                  <Label htmlFor="generateVariants">Generate Variants</Label>
                  <p className="text-xs text-muted-foreground">Create multiple versions</p>
                </div>
                <Switch
                  id="generateVariants"
                  checked={formData.generateVariants}
                  onCheckedChange={(checked) => setFormData({ ...formData, generateVariants: checked })}
                />
              </div>


              <div>
                <Label>Psychological Triggers (Optional)</Label>
                <p className="text-xs text-muted-foreground mb-3">Select triggers to include</p>
                <div className="flex flex-wrap gap-2">
                  {PSYCHOLOGICAL_TRIGGERS.map((trigger) => (
                    <Badge
                      key={trigger.value}
                      variant={formData.triggers?.includes(trigger.value) ? "default" : "outline"}
                      className="cursor-pointer"
                      onClick={() => toggleTrigger(trigger.value)}
                    >
                      {formData.triggers?.includes(trigger.value) && (
                        <Check className="w-3 h-3 mr-1" />
                      )}
                      {trigger.label}
                    </Badge>
                  ))}
                </div>
              </div>

              {brandVoices.length > 0 && (
                <div>
                  <Label htmlFor="brandVoice">Brand Voice (Optional)</Label>
                  <Select
                    value={formData.brandVoiceId || "none"}
                    onValueChange={(value) => setFormData({ ...formData, brandVoiceId: value === "none" ? undefined : value })}
                  >
                    <SelectTrigger className="mt-1.5">
                      <SelectValue placeholder="No brand voice" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No Brand Voice</SelectItem>
                      {brandVoices
                        .filter(bv => bv.completion_percentage === 100)
                        .map((bv) => (
                          <SelectItem key={bv.id} value={bv.id}>
                            {bv.name}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={handlePrevious}
              disabled={currentStep === 1}
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>

            {currentStep < 4 ? (
              <Button type="button" onClick={handleNext}>
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button type="submit">
                {editingProject ? "Update Project" : "Create Project"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
