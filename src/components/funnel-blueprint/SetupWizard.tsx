import { useState } from "react";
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
import { Card } from "@/components/ui/card";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { CompetitorSelectionGrid } from "./CompetitorSelectionGrid";

interface SetupWizardProps {
  onComplete: (data: {
    name: string;
    business_name: string;
    industry: string;
    target_market: string;
    current_funnel_stage: string;
    competitor_ids: string[];
  }) => void;
  onCancel: () => void;
}

export function SetupWizard({ onComplete, onCancel }: SetupWizardProps) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    name: "",
    business_name: "",
    industry: "",
    target_market: "",
    current_funnel_stage: "no_funnel",
    competitor_ids: [] as string[],
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = "Project name is required";
    if (!formData.business_name.trim()) newErrors.business_name = "Business name is required";
    if (!formData.industry.trim()) newErrors.industry = "Industry is required";
    if (!formData.target_market.trim()) newErrors.target_market = "Target market is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (formData.competitor_ids.length === 0) {
      newErrors.competitors = "Select at least 1 competitor";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) {
      setStep(2);
    } else if (step === 2 && validateStep2()) {
      onComplete(formData);
    }
  };

  return (
    <Card className="p-6 max-w-4xl mx-auto">
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">Create Funnel Blueprint</h2>
          <span className="text-sm text-muted-foreground">Step {step} of 2</span>
        </div>
        <div className="h-2 bg-secondary rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(step / 2) * 100}%` }}
          />
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold mb-4">Business Context</h3>

          <div className="space-y-2">
            <Label htmlFor="name">Project Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g., Q1 2024 Funnel Strategy"
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="business_name">Your Business Name *</Label>
            <Input
              id="business_name"
              value={formData.business_name}
              onChange={(e) => setFormData({ ...formData, business_name: e.target.value })}
              placeholder="e.g., Acme Corp"
            />
            {errors.business_name && <p className="text-sm text-destructive">{errors.business_name}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="industry">Industry *</Label>
            <Input
              id="industry"
              value={formData.industry}
              onChange={(e) => setFormData({ ...formData, industry: e.target.value })}
              placeholder="e.g., SaaS, E-commerce, Coaching"
            />
            {errors.industry && <p className="text-sm text-destructive">{errors.industry}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="target_market">Target Market Description *</Label>
            <Textarea
              id="target_market"
              value={formData.target_market}
              onChange={(e) => setFormData({ ...formData, target_market: e.target.value })}
              placeholder="Describe your ideal customers, their pain points, and what they're looking for..."
              rows={4}
            />
            {errors.target_market && <p className="text-sm text-destructive">{errors.target_market}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="funnel_stage">Current Funnel Stage</Label>
            <Select
              value={formData.current_funnel_stage}
              onValueChange={(value) => setFormData({ ...formData, current_funnel_stage: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="no_funnel">No funnel (starting from scratch)</SelectItem>
                <SelectItem value="basic">Basic funnel (landing page + simple flow)</SelectItem>
                <SelectItem value="advanced">Advanced funnel (multi-step with optimization)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="mb-4">
            <h3 className="text-lg font-semibold mb-2">Select Competitors to Analyze</h3>
            <p className="text-sm text-muted-foreground">
              Choose 2-3 competitors with similar target markets for best insights. Only competitors with analyzed data will appear.
            </p>
          </div>

          <CompetitorSelectionGrid
            selectedIds={formData.competitor_ids}
            onSelectionChange={(ids) => setFormData({ ...formData, competitor_ids: ids })}
          />

          {errors.competitors && (
            <p className="text-sm text-destructive">{errors.competitors}</p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between mt-6 pt-6 border-t">
        <Button variant="outline" onClick={step === 1 ? onCancel : () => setStep(1)}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          {step === 1 ? "Cancel" : "Back"}
        </Button>

        <Button onClick={handleNext}>
          {step === 1 ? (
            <>
              Next
              <ArrowRight className="h-4 w-4 ml-2" />
            </>
          ) : (
            "Generate Blueprint"
          )}
        </Button>
      </div>
    </Card>
  );
}
