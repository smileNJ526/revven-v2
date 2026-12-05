import { useState, useEffect } from "react";
import { VSLProject } from "@/pages/v2/VSLGenerator";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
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
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { Check, Sparkles, Wand2, Target, Lightbulb, Settings, Settings2 } from "lucide-react";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Omit<VSLProject, "id" | "createdAt" | "updatedAt">) => void;
  editingProject: VSLProject | null;
}

export function ProjectModal({ open, onOpenChange, onSave, editingProject }: ProjectModalProps) {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(1);
  const [mode, setMode] = useState<"simple" | "advanced">("simple");
  const [formData, setFormData] = useState<Partial<VSLProject>>({
    projectName: "",
    mode: "simple",
    productName: "",
    whatItDoes: "",
    monthlyPrice: 0,
    annualPrice: 0,
    targetAudience: "",
    mainBenefit: "",
    uniqueMechanism: "",
    mainProblem: "",
    whatTheyTried: "",
    dreamOutcome: "",
    vslLength: "12-15 min",
    tone: "Professional",
    energyLevel: 7,
    guarantee: "60 Days",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showModeSelection, setShowModeSelection] = useState(!editingProject);

  useEffect(() => {
    if (open && editingProject) {
      setFormData(editingProject);
      setMode(editingProject.mode);
      setShowModeSelection(false);
      setCurrentStep(1);
    } else if (open && !editingProject) {
      setFormData({
        projectName: "",
        mode: "simple",
        productName: "",
        whatItDoes: "",
        monthlyPrice: 0,
        annualPrice: 0,
        targetAudience: "",
        mainBenefit: "",
        uniqueMechanism: "",
        mainProblem: "",
        whatTheyTried: "",
        dreamOutcome: "",
        vslLength: "12-15 min",
        tone: "Professional",
        energyLevel: 7,
        guarantee: "60 Days",
      });
      setMode("simple");
      setShowModeSelection(true);
      setCurrentStep(1);
    }
    setErrors({});
  }, [editingProject, open]);

  const validateStep = (step: number): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (step === 1) {
      if (!formData.projectName?.trim()) newErrors.projectName = "Required";
      if (!formData.productName?.trim()) newErrors.productName = "Required";
      if (!formData.whatItDoes?.trim()) newErrors.whatItDoes = "Required";
      if (!formData.monthlyPrice && !formData.annualPrice) newErrors.pricing = "At least one price (monthly or annual) is required";
      if (formData.monthlyPrice && formData.monthlyPrice <= 0) newErrors.monthlyPrice = "Monthly price must be greater than 0";
      if (formData.annualPrice && formData.annualPrice <= 0) newErrors.annualPrice = "Annual price must be greater than 0";
    }
    if (step === 2) {
      if (!formData.targetAudience?.trim()) newErrors.targetAudience = "Required";
      if (!formData.mainProblem?.trim()) newErrors.mainProblem = "Required";
      if (!formData.whatTheyTried?.trim()) newErrors.whatTheyTried = "Required";
      if (!formData.dreamOutcome?.trim()) newErrors.dreamOutcome = "Required";
    }
    if (step === 3) {
      if (!formData.mainBenefit?.trim()) newErrors.mainBenefit = "Required";
      if (!formData.uniqueMechanism?.trim()) newErrors.uniqueMechanism = "Required";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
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
    if (currentStep < (mode === "advanced" ? 4 : 3)) {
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
    onSave({ ...formData, mode } as Omit<VSLProject, "id" | "createdAt" | "updatedAt">);
  };

  if (showModeSelection) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="v2-theme max-w-2xl bg-background border-border/60 shadow-2xl p-8">
          <DialogHeader className="mb-6">
            <DialogTitle className="text-2xl font-bold tracking-tight text-center">Choose VSL Mode</DialogTitle>
          </DialogHeader>
          <div className="grid md:grid-cols-2 gap-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setMode("simple");
                setShowModeSelection(false);
                setFormData({ ...formData, mode: "simple" });
              }}
              className="h-auto flex flex-col items-center justify-center p-8 border-2 border-border/50 rounded-2xl bg-card hover:border-primary hover:bg-primary/5 transition-all text-center space-y-4 group whitespace-normal"
            >
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Wand2 className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground">Simple Mode</h3>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-secondary text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Recommended</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2">Quick setup, AI handles the heavy lifting. Great for most products.</p>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setMode("advanced");
                setShowModeSelection(false);
                setFormData({ ...formData, mode: "advanced" });
              }}
              className="h-auto flex flex-col items-center justify-center p-8 border-2 border-border/50 rounded-2xl bg-card hover:border-primary hover:bg-primary/5 transition-all text-center space-y-4 group whitespace-normal"
            >
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Settings2 className="h-8 w-8 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground">Advanced Mode</h3>
                <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full bg-secondary text-[11px] font-bold uppercase tracking-wider text-muted-foreground">For Experts</span>
              </div>
              <p className="text-sm text-muted-foreground mt-2">Full control over market sophistication, objections, and deep psychology.</p>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const steps = [
    { step: 1, title: "Basics", desc: "Product details", icon: <Target className="h-4 w-4" /> },
    { step: 2, title: "Audience", desc: "Pain & desires", icon: <Settings className="h-4 w-4" /> },
    { step: 3, title: "Solution", desc: "Offer & style", icon: <Lightbulb className="h-4 w-4" /> }
  ];

  if (mode === "advanced") {
    steps.push({ step: 4, title: "Advanced", desc: "Deep psychology", icon: <Settings2 className="h-4 w-4" /> });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="v2-theme max-w-5xl p-0 gap-0 overflow-hidden bg-background border-border/60 shadow-2xl sm:rounded-2xl">
        <div className="flex flex-col md:flex-row h-[85vh] md:h-[700px] max-h-screen">
          {/* Sidebar */}
          <div className="w-full md:w-64 bg-secondary/30 p-6 border-b md:border-b-0 md:border-r border-border/50 flex flex-col shrink-0">
            <DialogTitle className="text-xl font-bold mb-8 text-foreground tracking-tight flex flex-col gap-1">
              {editingProject ? "Edit VSL Project" : "New VSL Project"}
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary">{mode} Mode</span>
            </DialogTitle>
            
            <div className="space-y-2 flex-1 hidden md:block">
              {steps.map(s => (
                <div key={s.step} className={`p-3 rounded-xl flex flex-col gap-1.5 transition-all ${currentStep === s.step ? 'bg-card shadow-sm border border-border/50' : currentStep > s.step ? 'text-foreground' : 'text-muted-foreground opacity-60'}`}>
                  <div className="flex items-center gap-2.5">
                    <div className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold ${currentStep >= s.step ? 'bg-primary text-primary-foreground' : 'bg-muted border border-border'}`}>
                      {currentStep > s.step ? <Check className="h-3.5 w-3.5" /> : s.step}
                    </div>
                    <span className="text-sm font-semibold">{s.title}</span>
                  </div>
                  <span className="text-[11px] pl-8 leading-tight">{s.desc}</span>
                </div>
              ))}
            </div>
            {/* Mobile Progress */}
            <div className="md:hidden flex items-center gap-2">
              <span className="text-sm font-semibold">Step {currentStep} of {steps.length}</span>
              <div className="h-1.5 flex-1 bg-muted rounded-full overflow-hidden">
                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${(currentStep / steps.length) * 100}%` }} />
              </div>
            </div>
          </div>

          {/* Main Form Area */}
          <div className="flex-1 flex flex-col h-full overflow-hidden bg-card">
            <div className="flex-1 overflow-y-auto p-6 md:p-8 scroll-smooth">
              <form id="vsl-project-form" onSubmit={handleSubmit} className="space-y-8 max-w-2xl mx-auto pb-4">
                
                {/* Step 1: Basics */}
                {currentStep === 1 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div>
                      <Label htmlFor="projectName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Project Name *</Label>
                      <Input
                        id="projectName"
                        value={formData.projectName}
                        onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                        placeholder="e.g., Q4 Product Launch VSL"
                        className={`mt-2 h-11 bg-background ${errors.projectName ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="productName" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Product/Service Name *</Label>
                      <Input
                        id="productName"
                        value={formData.productName}
                        onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                        placeholder="e.g., FitTrack Pro"
                        className={`mt-2 h-11 bg-background ${errors.productName ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="whatItDoes" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">What It Does *</Label>
                      <Textarea
                        id="whatItDoes"
                        value={formData.whatItDoes}
                        onChange={(e) => setFormData({ ...formData, whatItDoes: e.target.value })}
                        placeholder="Simple description of your product/service"
                        rows={3}
                        className={`mt-2 resize-none bg-background ${errors.whatItDoes ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div className="space-y-4 p-5 rounded-xl bg-background border border-border/50 shadow-sm">
                      <div>
                        <Label className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-2">Pricing Options * 
                          {errors.pricing && <span className="text-[10px] text-destructive lowercase normal-case tracking-normal font-medium bg-destructive/10 px-2 py-0.5 rounded-full">{errors.pricing}</span>}
                        </Label>
                      </div>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <Label htmlFor="monthlyPrice" className="text-[11px] font-semibold text-muted-foreground">Monthly Price</Label>
                          <div className="relative mt-1.5">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                            <Input
                              id="monthlyPrice"
                              type="number"
                              value={formData.monthlyPrice || ""}
                              onChange={(e) => setFormData({ ...formData, monthlyPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                              placeholder="97"
                              className="pl-7 h-10"
                            />
                          </div>
                          {errors.monthlyPrice && <p className="text-xs text-destructive mt-1">{errors.monthlyPrice}</p>}
                        </div>

                        <div>
                          <Label htmlFor="annualPrice" className="text-[11px] font-semibold text-muted-foreground">Annual Price (Paid in Full)</Label>
                          <div className="relative mt-1.5">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                            <Input
                              id="annualPrice"
                              type="number"
                              value={formData.annualPrice || ""}
                              onChange={(e) => setFormData({ ...formData, annualPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                              placeholder="970"
                              className="pl-7 h-10"
                            />
                          </div>
                          {errors.annualPrice && <p className="text-xs text-destructive mt-1">{errors.annualPrice}</p>}
                          {formData.monthlyPrice && formData.annualPrice && formData.monthlyPrice > 0 && formData.annualPrice > 0 && (
                            <p className="text-[10px] font-medium text-primary mt-1.5">
                              Savings: ${(formData.monthlyPrice * 12 - formData.annualPrice).toFixed(2)} 
                              ({(((formData.monthlyPrice * 12 - formData.annualPrice) / (formData.monthlyPrice * 12)) * 100).toFixed(0)}% off)
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Step 2: Audience & Problem */}
                {currentStep === 2 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div>
                      <Label htmlFor="targetAudience" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Target Audience *</Label>
                      <Textarea
                        id="targetAudience"
                        value={formData.targetAudience}
                        onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                        placeholder="e.g., Busy agency owners who struggle to find time for lead generation"
                        rows={3}
                        className={`mt-2 resize-none bg-background ${errors.targetAudience ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="mainProblem" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Their Main Problem *</Label>
                      <Textarea
                        id="mainProblem"
                        value={formData.mainProblem}
                        onChange={(e) => setFormData({ ...formData, mainProblem: e.target.value })}
                        placeholder="What keeps them up at night?"
                        rows={3}
                        className={`mt-2 resize-none bg-background ${errors.mainProblem ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="whatTheyTried" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">What They've Tried Before *</Label>
                      <Textarea
                        id="whatTheyTried"
                        value={formData.whatTheyTried}
                        onChange={(e) => setFormData({ ...formData, whatTheyTried: e.target.value })}
                        placeholder="Failed solutions and why they didn't work"
                        rows={3}
                        className={`mt-2 resize-none bg-background ${errors.whatTheyTried ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="dreamOutcome" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Their Dream Outcome *</Label>
                      <Textarea
                        id="dreamOutcome"
                        value={formData.dreamOutcome}
                        onChange={(e) => setFormData({ ...formData, dreamOutcome: e.target.value })}
                        placeholder="What is the ultimate state they want to achieve?"
                        rows={3}
                        className={`mt-2 resize-none bg-background ${errors.dreamOutcome ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>
                  </div>
                )}

                {/* Step 3: Solution & Style */}
                {currentStep === 3 && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    <div>
                      <Label htmlFor="mainBenefit" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Main Benefit *</Label>
                      <Input
                        id="mainBenefit"
                        value={formData.mainBenefit}
                        onChange={(e) => setFormData({ ...formData, mainBenefit: e.target.value })}
                        placeholder="The #1 result they get from your product"
                        className={`mt-2 h-11 bg-background ${errors.mainBenefit ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div>
                      <Label htmlFor="uniqueMechanism" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Unique Mechanism *</Label>
                      <Input
                        id="uniqueMechanism"
                        value={formData.uniqueMechanism}
                        onChange={(e) => setFormData({ ...formData, uniqueMechanism: e.target.value })}
                        placeholder="What makes this different/special? (e.g., 'The AI-Powered Matrix')"
                        className={`mt-2 h-11 bg-background ${errors.uniqueMechanism ? 'border-destructive ring-destructive' : ''}`}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">VSL Length</Label>
                        <Select 
                          value={formData.vslLength} 
                          onValueChange={(value) => setFormData({ ...formData, vslLength: value as VSLProject["vslLength"] })}
                        >
                          <SelectTrigger className="mt-2 h-11 bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="v2-theme">
                            <SelectItem value="10-12 min">10-12 minutes (Fast & punchy)</SelectItem>
                            <SelectItem value="12-15 min">12-15 minutes (Standard)</SelectItem>
                            <SelectItem value="15-20 min">15-20 minutes (Deep dive)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div>
                        <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Tone</Label>
                        <Select 
                          value={formData.tone} 
                          onValueChange={(value) => setFormData({ ...formData, tone: value as VSLProject["tone"] })}
                        >
                          <SelectTrigger className="mt-2 h-11 bg-background">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="v2-theme">
                            <SelectItem value="Professional">Professional</SelectItem>
                            <SelectItem value="Casual">Casual & Relatable</SelectItem>
                            <SelectItem value="Inspirational">Inspirational</SelectItem>
                            <SelectItem value="Educational">Educational & Logical</SelectItem>
                            <SelectItem value="Friendly">Friendly & Approachable</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="p-5 rounded-xl bg-background border border-border/50 shadow-sm space-y-4">
                      <div>
                        <div className="flex justify-between items-center mb-4">
                          <Label className="text-xs font-bold uppercase tracking-wider text-foreground">Energy Level</Label>
                          <span className="text-sm font-bold w-6 h-6 flex items-center justify-center bg-secondary rounded-md">{formData.energyLevel}</span>
                        </div>
                        <Slider
                          value={[formData.energyLevel || 7]}
                          onValueChange={([value]) => setFormData({ ...formData, energyLevel: value })}
                          min={1}
                          max={10}
                          step={1}
                        />
                        <div className="flex justify-between text-[10px] uppercase font-bold tracking-wider text-muted-foreground mt-2">
                          <span>Calm</span>
                          <span>High Energy</span>
                        </div>
                      </div>
                    </div>

                    <div>
                      <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Money-Back Guarantee</Label>
                      <Select 
                        value={formData.guarantee} 
                        onValueChange={(value) => setFormData({ ...formData, guarantee: value as VSLProject["guarantee"] })}
                      >
                        <SelectTrigger className="mt-2 h-11 bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="v2-theme">
                          <SelectItem value="30 Days">30 Days</SelectItem>
                          <SelectItem value="60 Days">60 Days</SelectItem>
                          <SelectItem value="90 Days">90 Days</SelectItem>
                          <SelectItem value="Custom">Custom</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}

                {/* Step 4: Advanced */}
                {currentStep === 4 && mode === "advanced" && (
                  <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                    
                    <div className="space-y-4 p-5 rounded-xl bg-background border border-border/50 shadow-sm">
                      <Label className="text-xs font-bold uppercase tracking-wider text-foreground">Market Sophistication Level</Label>
                      <Select 
                        value={formData.marketSophistication?.toString() || "3"} 
                        onValueChange={(value) => setFormData({ ...formData, marketSophistication: parseInt(value) })}
                      >
                        <SelectTrigger className="h-11 bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="v2-theme">
                          <SelectItem value="1">Level 1 - New Market (Tell a claim)</SelectItem>
                          <SelectItem value="2">Level 2 - Learning Phase (Expand claim)</SelectItem>
                          <SelectItem value="3">Level 3 - Comparison Shopping (New mechanism)</SelectItem>
                          <SelectItem value="4">Level 4 - Skeptical Veterans (Expand mechanism)</SelectItem>
                          <SelectItem value="5">Level 5 - Seen It All (Identify with them)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-6 pt-2">
                      <div>
                        <Label htmlFor="objections" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Objections to Address</Label>
                        <Textarea
                          id="objections"
                          value={formData.objections || ""}
                          onChange={(e) => setFormData({ ...formData, objections: e.target.value })}
                          placeholder="List their main concerns and reasons they won't buy"
                          rows={3}
                          className="mt-2 bg-background"
                        />
                      </div>

                      <div>
                        <Label htmlFor="authority" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Authority/Credentials</Label>
                        <Textarea
                          id="authority"
                          value={formData.authority || ""}
                          onChange={(e) => setFormData({ ...formData, authority: e.target.value })}
                          placeholder="Creator credentials, expertise, media features, etc."
                          rows={2}
                          className="mt-2 bg-background"
                        />
                      </div>

                      <div>
                        <Label htmlFor="bonuses" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Bonuses Included</Label>
                        <Textarea
                          id="bonuses"
                          value={formData.bonuses || ""}
                          onChange={(e) => setFormData({ ...formData, bonuses: e.target.value })}
                          placeholder="List all bonuses with descriptions and their dollar value"
                          rows={3}
                          className="mt-2 bg-background"
                        />
                      </div>

                      <div>
                        <Label htmlFor="caseStudies" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Case Study Details</Label>
                        <Textarea
                          id="caseStudies"
                          value={formData.caseStudies || ""}
                          onChange={(e) => setFormData({ ...formData, caseStudies: e.target.value })}
                          placeholder="2-3 specific success stories (Name, situation before, result after)"
                          rows={3}
                          className="mt-2 bg-background"
                        />
                      </div>

                      <div>
                        <Label htmlFor="reviews" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Customer Reviews (Text)</Label>
                        <Textarea
                          id="reviews"
                          value={formData.reviews || ""}
                          onChange={(e) => setFormData({ ...formData, reviews: e.target.value })}
                          placeholder="Paste 10-20 actual customer reviews here"
                          rows={4}
                          className="mt-2 bg-background text-[13px] font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </form>
            </div>

            {/* Footer */}
            <div className="border-t border-border/50 p-4 bg-background flex items-center justify-between">
              <Button
                variant="ghost"
                onClick={handlePrevious}
                disabled={currentStep === 1}
                className="font-medium"
              >
                Back
              </Button>
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => onOpenChange(false)} className="font-medium">
                  Cancel
                </Button>
                {currentStep < (mode === "advanced" ? 4 : 3) ? (
                  <Button onClick={handleNext} className="font-medium px-6 shadow-sm">
                    Next Step
                  </Button>
                ) : (
                  <Button onClick={handleSubmit} className="font-medium px-6 shadow-sm">
                    {editingProject ? "Save Changes" : "Create Project"}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
