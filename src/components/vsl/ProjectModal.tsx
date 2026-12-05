import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { VSLProject } from "@/pages/VSLGenerator";

interface ProjectModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (project: Omit<VSLProject, "id" | "createdAt" | "updatedAt">) => void;
  editingProject: VSLProject | null;
}

export const ProjectModal = ({ open, onOpenChange, onSave, editingProject }: ProjectModalProps) => {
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
    if (editingProject) {
      setFormData(editingProject);
      setMode(editingProject.mode);
      setShowModeSelection(false);
    } else if (open) {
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
    }
    setErrors({});
  }, [editingProject, open]);

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.projectName?.trim()) newErrors.projectName = "Project name is required";
    if (!formData.productName?.trim()) newErrors.productName = "Product/Service name is required";
    if (!formData.whatItDoes?.trim()) newErrors.whatItDoes = "Description is required";
    if (!formData.monthlyPrice && !formData.annualPrice) {
      newErrors.pricing = "At least one price (monthly or annual) is required";
    }
    if (formData.monthlyPrice && formData.monthlyPrice <= 0) newErrors.monthlyPrice = "Monthly price must be greater than 0";
    if (formData.annualPrice && formData.annualPrice <= 0) newErrors.annualPrice = "Annual price must be greater than 0";
    if (!formData.targetAudience?.trim()) newErrors.targetAudience = "Target audience is required";
    if (!formData.mainBenefit?.trim()) newErrors.mainBenefit = "Main benefit is required";
    if (!formData.uniqueMechanism?.trim()) newErrors.uniqueMechanism = "Unique mechanism is required";
    if (!formData.mainProblem?.trim()) newErrors.mainProblem = "Main problem is required";
    if (!formData.whatTheyTried?.trim()) newErrors.whatTheyTried = "What they've tried is required";
    if (!formData.dreamOutcome?.trim()) newErrors.dreamOutcome = "Dream outcome is required";
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (validate()) {
      onSave({ ...formData, mode } as Omit<VSLProject, "id" | "createdAt" | "updatedAt">);
    }
  };

  if (showModeSelection) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Choose Your Mode</DialogTitle>
          </DialogHeader>
          <div className="grid md:grid-cols-2 gap-4 py-6">
            <button
              onClick={() => {
                setMode("simple");
                setShowModeSelection(false);
                setFormData({ ...formData, mode: "simple" });
              }}
              className="p-6 border-2 rounded-sm hover:border-primary transition-colors text-left space-y-2"
            >
              <h3 className="text-xl font-semibold">Simple Mode</h3>
              <p className="text-sm text-muted-foreground">Recommended</p>
              <p className="text-sm">Quick setup, great results</p>
            </button>
            <button
              onClick={() => {
                setMode("advanced");
                setShowModeSelection(false);
                setFormData({ ...formData, mode: "advanced" });
              }}
              className="p-6 border-2 rounded-sm hover:border-primary transition-colors text-left space-y-2"
            >
              <h3 className="text-xl font-semibold">Advanced Mode</h3>
              <p className="text-sm text-muted-foreground">For Experts</p>
              <p className="text-sm">Full control over every element</p>
            </button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingProject ? "Edit VSL Project" : "New VSL Project"}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              ({mode === "simple" ? "Simple" : "Advanced"} Mode)
            </span>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="basic" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="basic">Basic Information</TabsTrigger>
            <TabsTrigger value="details" disabled={mode === "simple"}>
              Advanced Details
            </TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4 mt-4">
            <div>
              <Label htmlFor="projectName">Project Name *</Label>
              <Input
                id="projectName"
                value={formData.projectName}
                onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
                placeholder="e.g., Product Launch VSL"
              />
              {errors.projectName && <p className="text-sm text-destructive mt-1">{errors.projectName}</p>}
            </div>

            <div>
              <Label htmlFor="productName">Product/Service Name *</Label>
              <Input
                id="productName"
                value={formData.productName}
                onChange={(e) => setFormData({ ...formData, productName: e.target.value })}
                placeholder="e.g., FitTrack Pro"
              />
              {errors.productName && <p className="text-sm text-destructive mt-1">{errors.productName}</p>}
            </div>

            <div>
              <Label htmlFor="whatItDoes">What It Does *</Label>
              <Textarea
                id="whatItDoes"
                value={formData.whatItDoes}
                onChange={(e) => setFormData({ ...formData, whatItDoes: e.target.value })}
                placeholder="Simple description of your product/service"
                rows={3}
              />
              {errors.whatItDoes && <p className="text-sm text-destructive mt-1">{errors.whatItDoes}</p>}
            </div>

            <div className="space-y-4">
              <Label>Pricing Options *</Label>
              {errors.pricing && <p className="text-sm text-destructive">{errors.pricing}</p>}
              
              <div>
                <Label htmlFor="monthlyPrice">Monthly Price</Label>
                <Input
                  id="monthlyPrice"
                  type="number"
                  value={formData.monthlyPrice || ""}
                  onChange={(e) => setFormData({ ...formData, monthlyPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                  placeholder="e.g., 97"
                />
                {errors.monthlyPrice && <p className="text-sm text-destructive mt-1">{errors.monthlyPrice}</p>}
              </div>

              <div>
                <Label htmlFor="annualPrice">Annual Price (Paid in Full)</Label>
                <Input
                  id="annualPrice"
                  type="number"
                  value={formData.annualPrice || ""}
                  onChange={(e) => setFormData({ ...formData, annualPrice: e.target.value ? parseFloat(e.target.value) : undefined })}
                  placeholder="e.g., 970 (discounted from $1,164)"
                />
                {errors.annualPrice && <p className="text-sm text-destructive mt-1">{errors.annualPrice}</p>}
                {formData.monthlyPrice && formData.annualPrice && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Savings: ${(formData.monthlyPrice * 12 - formData.annualPrice).toFixed(2)} 
                    ({(((formData.monthlyPrice * 12 - formData.annualPrice) / (formData.monthlyPrice * 12)) * 100).toFixed(0)}% off)
                  </p>
                )}
              </div>
            </div>

            <div>
              <Label htmlFor="targetAudience">Target Audience *</Label>
              <Textarea
                id="targetAudience"
                value={formData.targetAudience}
                onChange={(e) => setFormData({ ...formData, targetAudience: e.target.value })}
                placeholder="Who is this for?"
                rows={3}
              />
              {errors.targetAudience && <p className="text-sm text-destructive mt-1">{errors.targetAudience}</p>}
            </div>

            <div>
              <Label htmlFor="mainBenefit">Main Benefit *</Label>
              <Input
                id="mainBenefit"
                value={formData.mainBenefit}
                onChange={(e) => setFormData({ ...formData, mainBenefit: e.target.value })}
                placeholder="The #1 result they get"
              />
              {errors.mainBenefit && <p className="text-sm text-destructive mt-1">{errors.mainBenefit}</p>}
            </div>

            <div>
              <Label htmlFor="uniqueMechanism">Unique Mechanism *</Label>
              <Input
                id="uniqueMechanism"
                value={formData.uniqueMechanism}
                onChange={(e) => setFormData({ ...formData, uniqueMechanism: e.target.value })}
                placeholder="What makes this different/special?"
              />
              {errors.uniqueMechanism && <p className="text-sm text-destructive mt-1">{errors.uniqueMechanism}</p>}
            </div>

            <div>
              <Label htmlFor="mainProblem">Their Main Problem *</Label>
              <Textarea
                id="mainProblem"
                value={formData.mainProblem}
                onChange={(e) => setFormData({ ...formData, mainProblem: e.target.value })}
                placeholder="What keeps them up at night?"
                rows={3}
              />
              {errors.mainProblem && <p className="text-sm text-destructive mt-1">{errors.mainProblem}</p>}
            </div>

            <div>
              <Label htmlFor="whatTheyTried">What They've Tried Before *</Label>
              <Textarea
                id="whatTheyTried"
                value={formData.whatTheyTried}
                onChange={(e) => setFormData({ ...formData, whatTheyTried: e.target.value })}
                placeholder="Failed solutions"
                rows={3}
              />
              {errors.whatTheyTried && <p className="text-sm text-destructive mt-1">{errors.whatTheyTried}</p>}
            </div>

            <div>
              <Label htmlFor="dreamOutcome">Their Dream Outcome *</Label>
              <Textarea
                id="dreamOutcome"
                value={formData.dreamOutcome}
                onChange={(e) => setFormData({ ...formData, dreamOutcome: e.target.value })}
                placeholder="What they really want"
                rows={3}
              />
              {errors.dreamOutcome && <p className="text-sm text-destructive mt-1">{errors.dreamOutcome}</p>}
            </div>

            <div>
              <Label>VSL Length</Label>
              <Select 
                value={formData.vslLength} 
                onValueChange={(value) => setFormData({ ...formData, vslLength: value as VSLProject["vslLength"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[9999] bg-popover pointer-events-auto">
                  <SelectItem value="10-12 min">10-12 minutes</SelectItem>
                  <SelectItem value="12-15 min">12-15 minutes</SelectItem>
                  <SelectItem value="15-20 min">15-20 minutes</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Tone</Label>
              <Select 
                value={formData.tone} 
                onValueChange={(value) => setFormData({ ...formData, tone: value as VSLProject["tone"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[9999] bg-popover pointer-events-auto">
                  <SelectItem value="Professional">Professional</SelectItem>
                  <SelectItem value="Casual">Casual</SelectItem>
                  <SelectItem value="Inspirational">Inspirational</SelectItem>
                  <SelectItem value="Educational">Educational</SelectItem>
                  <SelectItem value="Friendly">Friendly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>Energy Level: {formData.energyLevel}/10</Label>
              <Slider
                value={[formData.energyLevel || 7]}
                onValueChange={([value]) => setFormData({ ...formData, energyLevel: value })}
                min={1}
                max={10}
                step={1}
                className="mt-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>Calm</span>
                <span>High Energy</span>
              </div>
            </div>

            <div>
              <Label>Money-Back Guarantee</Label>
              <Select 
                value={formData.guarantee} 
                onValueChange={(value) => setFormData({ ...formData, guarantee: value as VSLProject["guarantee"] })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[9999] bg-popover pointer-events-auto">
                  <SelectItem value="30 Days">30 Days</SelectItem>
                  <SelectItem value="60 Days">60 Days</SelectItem>
                  <SelectItem value="90 Days">90 Days</SelectItem>
                  <SelectItem value="Custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </TabsContent>

          <TabsContent value="details" className="space-y-4 mt-4">
            <div>
              <Label htmlFor="reviews">Customer Reviews</Label>
              <Textarea
                id="reviews"
                value={formData.reviews || ""}
                onChange={(e) => setFormData({ ...formData, reviews: e.target.value })}
                placeholder="Paste 10-20 actual customer reviews"
                rows={5}
              />
            </div>

            <div>
              <Label>Market Sophistication Level</Label>
              <Select 
                value={formData.marketSophistication?.toString() || "3"} 
                onValueChange={(value) => setFormData({ ...formData, marketSophistication: parseInt(value) })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="z-[9999] bg-popover pointer-events-auto">
                  <SelectItem value="1">Level 1 - New Market</SelectItem>
                  <SelectItem value="2">Level 2 - Learning Phase</SelectItem>
                  <SelectItem value="3">Level 3 - Comparison Shopping</SelectItem>
                  <SelectItem value="4">Level 4 - Skeptical Veterans</SelectItem>
                  <SelectItem value="5">Level 5 - Seen It All</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="objections">Objections to Address</Label>
              <Textarea
                id="objections"
                value={formData.objections || ""}
                onChange={(e) => setFormData({ ...formData, objections: e.target.value })}
                placeholder="List their main concerns"
                rows={4}
              />
            </div>

            <div>
              <Label htmlFor="bonuses">Bonuses Included</Label>
              <Textarea
                id="bonuses"
                value={formData.bonuses || ""}
                onChange={(e) => setFormData({ ...formData, bonuses: e.target.value })}
                placeholder="List all bonuses with descriptions"
                rows={4}
              />
            </div>

            <div>
              <Label htmlFor="caseStudies">Case Study Details</Label>
              <Textarea
                id="caseStudies"
                value={formData.caseStudies || ""}
                onChange={(e) => setFormData({ ...formData, caseStudies: e.target.value })}
                placeholder="2-3 specific success stories"
                rows={4}
              />
            </div>

            <div>
              <Label htmlFor="authority">Authority/Credentials</Label>
              <Textarea
                id="authority"
                value={formData.authority || ""}
                onChange={(e) => setFormData({ ...formData, authority: e.target.value })}
                placeholder="Creator credentials and expertise"
                rows={3}
              />
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-2 mt-6">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave}>
            {editingProject ? "Save Changes" : "Create Project"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
