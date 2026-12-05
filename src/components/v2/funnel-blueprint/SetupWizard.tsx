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
import { ArrowLeft, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CompetitorSelectionGrid } from "./CompetitorSelectionGrid";
import type { WizardData } from "./types";

interface SetupWizardProps {
  onComplete: (data: WizardData) => void;
  onCancel: () => void;
  isDark: boolean;
}

export function SetupWizard({ onComplete, onCancel, isDark }: SetupWizardProps) {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<WizardData>({
    name: "",
    business_name: "",
    industry: "",
    target_market: "",
    current_funnel_stage: "no_funnel",
    competitor_ids: [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = "Project name is required";
    if (!formData.business_name.trim())
      newErrors.business_name = "Business name is required";
    if (!formData.industry.trim()) newErrors.industry = "Industry is required";
    if (!formData.target_market.trim())
      newErrors.target_market = "Target market is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (formData.competitor_ids.length === 0)
      newErrors.competitors = "Select at least 1 competitor";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) onComplete(formData);
  };

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-border/60 bg-card p-6 shadow-sm sm:p-8">
      <div className="mb-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Create funnel blueprint
          </h2>
          <span className="shrink-0 text-sm text-muted-foreground">
            Step {step} of 2
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(step / 2) * 100}%` }}
          />
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Business context
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us about your business so the blueprint is tailored to you.
              All fields are required.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="fb-name">Project name</Label>
            <Input
              id="fb-name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
              placeholder="e.g., Q1 2026 funnel strategy"
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fb-business">Your business name</Label>
            <Input
              id="fb-business"
              value={formData.business_name}
              onChange={(e) =>
                setFormData({ ...formData, business_name: e.target.value })
              }
              placeholder="e.g., Acme Corp"
            />
            {errors.business_name && (
              <p className="text-sm text-destructive">{errors.business_name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fb-industry">Industry</Label>
            <Input
              id="fb-industry"
              value={formData.industry}
              onChange={(e) =>
                setFormData({ ...formData, industry: e.target.value })
              }
              placeholder="e.g., SaaS, e-commerce, coaching"
            />
            {errors.industry && (
              <p className="text-sm text-destructive">{errors.industry}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fb-market">Target market</Label>
            <Textarea
              id="fb-market"
              rows={4}
              value={formData.target_market}
              onChange={(e) =>
                setFormData({ ...formData, target_market: e.target.value })
              }
              placeholder="Describe your ideal customers, their pain points, and what they are looking for..."
            />
            {errors.target_market && (
              <p className="text-sm text-destructive">{errors.target_market}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="fb-stage">Current funnel stage</Label>
            <Select
              value={formData.current_funnel_stage}
              onValueChange={(value) =>
                setFormData({ ...formData, current_funnel_stage: value })
              }
            >
              <SelectTrigger id="fb-stage">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                <SelectItem value="no_funnel">
                  No funnel (starting from scratch)
                </SelectItem>
                <SelectItem value="basic">
                  Basic funnel (landing page + simple flow)
                </SelectItem>
                <SelectItem value="advanced">
                  Advanced funnel (multi-step with optimization)
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              Select competitors to analyze
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose 2-3 competitors with similar target markets for the best
              insights. Only competitors with analyzed data appear here.
            </p>
          </div>

          <CompetitorSelectionGrid
            selectedIds={formData.competitor_ids}
            onSelectionChange={(ids) =>
              setFormData({ ...formData, competitor_ids: ids })
            }
          />

          {errors.competitors && (
            <p className="text-sm text-destructive">{errors.competitors}</p>
          )}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between border-t border-border/60 pt-6">
        <Button
          variant="outline"
          onClick={step === 1 ? onCancel : () => setStep(1)}
          className="gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          {step === 1 ? "Cancel" : "Back"}
        </Button>

        <Button onClick={handleNext} className="gap-2">
          {step === 1 ? (
            <>
              Next
              <ArrowRight className="h-4 w-4" />
            </>
          ) : (
            "Generate Blueprint"
          )}
        </Button>
      </div>
    </div>
  );
}
