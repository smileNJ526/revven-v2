import { type KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { Loader2, Sparkles } from "lucide-react";

interface HookFormProps {
  product: string;
  setProduct: (v: string) => void;
  audience: string;
  setAudience: (v: string) => void;
  benefits: string;
  setBenefits: (v: string) => void;
  painPoints: string;
  setPainPoints: (v: string) => void;
  uniqueMechanism: string;
  setUniqueMechanism: (v: string) => void;
  urgency: string;
  setUrgency: (v: string) => void;
  isLoading: boolean;
  hasResults: boolean;
  onGenerate: () => void;
  isDark: boolean;
}

export function HookForm({
  product,
  setProduct,
  audience,
  setAudience,
  benefits,
  setBenefits,
  painPoints,
  setPainPoints,
  uniqueMechanism,
  setUniqueMechanism,
  urgency,
  setUrgency,
  isLoading,
  hasResults,
  onGenerate,
  isDark,
}: HookFormProps) {
  const canGenerate =
    product.trim() !== "" && audience.trim() !== "" && !isLoading;

  const handleRequiredKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && canGenerate) {
      e.preventDefault();
      onGenerate();
    }
  };

  return (
    <Card className="border-border/60">
      <CardHeader>
        <CardTitle className="text-lg">Describe your offer</CardTitle>
        <CardDescription>
          Start with the essentials. Add optional context to sharpen the hooks.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="product">
              Product <span className="text-primary">*</span>
            </Label>
            <Input
              id="product"
              placeholder="e.g., AI-powered email marketing platform"
              value={product}
              onChange={(e) => setProduct(e.target.value)}
              onKeyDown={handleRequiredKeyDown}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="audience">
              Target Audience <span className="text-primary">*</span>
            </Label>
            <Input
              id="audience"
              placeholder="e.g., Small business owners, SaaS founders"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
              onKeyDown={handleRequiredKeyDown}
            />
          </div>
        </div>

        <div className="space-y-4 rounded-xl border border-border/50 bg-muted/20 p-4">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Optional details
            </span>
            <span className="text-xs text-muted-foreground">
              More context, sharper hooks
            </span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="benefits">Key benefits</Label>
            <Textarea
              id="benefits"
              placeholder="e.g., Saves 10 hours per week, increases conversion by 35%"
              value={benefits}
              onChange={(e) => setBenefits(e.target.value)}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="painPoints">Pain points</Label>
            <Textarea
              id="painPoints"
              placeholder="e.g., Wasting time on manual email campaigns, low open rates"
              value={painPoints}
              onChange={(e) => setPainPoints(e.target.value)}
              rows={2}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="mechanism">Unique mechanism</Label>
            <Input
              id="mechanism"
              placeholder="e.g., Proprietary AI algorithm trained on 10M campaigns"
              value={uniqueMechanism}
              onChange={(e) => setUniqueMechanism(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="urgency">Urgency level</Label>
            <Select value={urgency} onValueChange={setUrgency}>
              <SelectTrigger id="urgency">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-2">
          <Button
            onClick={onGenerate}
            disabled={!canGenerate}
            className="w-full"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Generating hooks...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                {hasResults ? "Regenerate 10 hooks" : "Generate 10 hooks"}
              </>
            )}
          </Button>
          {!product.trim() || !audience.trim() ? (
            <p className="text-center text-xs text-muted-foreground">
              Add a product and target audience to get started.
            </p>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
