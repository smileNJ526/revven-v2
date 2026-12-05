import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { Switch } from "@/components/ui/switch";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { ChevronDown, Loader2, Palette, Sparkles } from "lucide-react";
import {
  ASPECT_RATIOS,
  COLOR_PRESETS,
  ICON_STYLES,
  INDUSTRIES,
  STYLES,
  VARIATION_OPTIONS,
} from "./constants";
import type { LogoFormState } from "./types";

interface LogoFormProps {
  form: LogoFormState;
  setField: <K extends keyof LogoFormState>(
    key: K,
    value: LogoFormState[K],
  ) => void;
  isDark: boolean;
  isGenerating: boolean;
  onGenerate: () => void;
}

export function LogoForm({
  form,
  setField,
  isDark,
  isGenerating,
  onGenerate,
}: LogoFormProps) {
  // Portal content (SelectContent) renders outside the themed root, so it must
  // carry the v2-theme class itself to pick up the tokens and dark mode.
  const portalTheme = cn("v2-theme", isDark && "dark");

  const industryPreset = COLOR_PRESETS[form.industry];
  const presetColors = industryPreset
    ? Array.isArray(industryPreset)
      ? industryPreset
      : [industryPreset]
    : [];

  return (
    <div className="space-y-6">
      {/* Essentials */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Brand basics</CardTitle>
          <CardDescription>
            Name, industry, and style are all you need to start.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="company-name">
              Company name <span className="text-destructive">*</span>
            </Label>
            <Input
              id="company-name"
              value={form.companyName}
              onChange={(e) => setField("companyName", e.target.value)}
              placeholder="e.g. Northwind Coffee"
              maxLength={50}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="industry">
              Industry <span className="text-destructive">*</span>
            </Label>
            <Select
              value={form.industry}
              onValueChange={(v) => setField("industry", v)}
            >
              <SelectTrigger id="industry">
                <SelectValue placeholder="Select your industry" />
              </SelectTrigger>
              <SelectContent className={portalTheme}>
                {INDUSTRIES.map((ind) => (
                  <SelectItem key={ind} value={ind}>
                    {ind}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="tagline">Tagline (optional)</Label>
            <Input
              id="tagline"
              value={form.tagline}
              onChange={(e) => setField("tagline", e.target.value)}
              placeholder="Your brand's tagline"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="style">
              Visual style <span className="text-destructive">*</span>
            </Label>
            <Select value={form.style} onValueChange={(v) => setField("style", v)}>
              <SelectTrigger id="style">
                <SelectValue placeholder="Select a style" />
              </SelectTrigger>
              <SelectContent className={portalTheme}>
                {STYLES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    <span className="flex flex-col">
                      <span className="font-medium">{s.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {s.description}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="icon-style">Logo type</Label>
            <Select
              value={form.iconStyle}
              onValueChange={(v) => setField("iconStyle", v)}
            >
              <SelectTrigger id="icon-style">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalTheme}>
                {ICON_STYLES.map((is) => (
                  <SelectItem key={is.value} value={is.value}>
                    <span className="flex flex-col">
                      <span className="font-medium">{is.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {is.description}
                      </span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Colors */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Colors</CardTitle>
          <CardDescription>
            {form.aiPickColors
              ? "AI will choose colors that fit your brand."
              : "Define your brand colors."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-primary/20 bg-primary/5 p-3">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-primary" />
              <Label htmlFor="ai-colors" className="cursor-pointer">
                Let AI choose colors
              </Label>
            </div>
            <Switch
              id="ai-colors"
              checked={form.aiPickColors}
              onCheckedChange={(v) => setField("aiPickColors", v)}
            />
          </div>

          {form.aiPickColors ? (
            <p className="rounded-lg border border-dashed border-border/70 bg-muted/30 px-3 py-3 text-sm text-muted-foreground">
              Turn this off to pick your own primary and secondary colors.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="primary-color">Primary color</Label>
                  <div className="flex gap-2">
                    <Input
                      id="primary-color"
                      type="color"
                      value={form.primaryColor}
                      onChange={(e) => setField("primaryColor", e.target.value)}
                      className="h-10 w-14 shrink-0 cursor-pointer p-1"
                    />
                    <Input
                      value={form.primaryColor}
                      onChange={(e) => setField("primaryColor", e.target.value)}
                      placeholder="#000000"
                      className="flex-1"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="secondary-color">Secondary (optional)</Label>
                  <div className="flex gap-2">
                    <Input
                      id="secondary-color"
                      type="color"
                      value={form.secondaryColor || "#ffffff"}
                      onChange={(e) =>
                        setField("secondaryColor", e.target.value)
                      }
                      className="h-10 w-14 shrink-0 cursor-pointer p-1"
                    />
                    <Input
                      value={form.secondaryColor}
                      onChange={(e) =>
                        setField("secondaryColor", e.target.value)
                      }
                      placeholder="#FFFFFF"
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>
              {presetColors.length > 0 && (
                <div className="space-y-2">
                  <Label>Industry presets</Label>
                  <div className="flex flex-wrap gap-2">
                    {presetColors.map((color, idx) => (
                      <Button
                        key={idx}
                        type="button"
                        variant="outline"
                        onClick={() => setField("primaryColor", color)}
                        className="h-9 w-9 shrink-0 rounded-md border-2 p-0 transition-transform hover:scale-110"
                        style={{ backgroundColor: color }}
                        title={color}
                        aria-label={`Use ${color} as primary color`}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Advanced */}
      <Collapsible>
        <Card>
          <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 p-6 text-left">
            <span className="flex flex-col gap-1">
              <span className="text-base font-semibold leading-none text-foreground">
                Advanced options
              </span>
              <span className="text-sm text-muted-foreground">
                Fine-tune output size, variations, and prompt behavior.
              </span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-4 px-6 pb-6">
              <div className="space-y-1.5">
                <Label htmlFor="additional-details">
                  Additional requirements
                </Label>
                <Textarea
                  id="additional-details"
                  value={form.additionalDetails}
                  onChange={(e) => setField("additionalDetails", e.target.value)}
                  placeholder="Any specific requirements or ideas..."
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="aspect-ratio">Aspect ratio</Label>
                  <Select
                    value={form.aspectRatio}
                    onValueChange={(v) => setField("aspectRatio", v)}
                  >
                    <SelectTrigger id="aspect-ratio">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={portalTheme}>
                      {ASPECT_RATIOS.map((ar) => (
                        <SelectItem key={ar.value} value={ar.value}>
                          {ar.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="variations">Variations</Label>
                  <Select
                    value={form.variationCount.toString()}
                    onValueChange={(v) => setField("variationCount", Number(v))}
                  >
                    <SelectTrigger id="variations">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className={portalTheme}>
                      {VARIATION_OPTIONS.map((v) => (
                        <SelectItem key={v.value} value={v.value.toString()}>
                          {v.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 pt-1">
                <div className="space-y-0.5">
                  <Label htmlFor="ai-enhancement">AI prompt enhancement</Label>
                  <p className="text-xs text-muted-foreground">
                    When on, AI rewrites your prompt for better results. Turn off
                    for precise control.
                  </p>
                </div>
                <Switch
                  id="ai-enhancement"
                  checked={form.useAIEnhancement}
                  onCheckedChange={(v) => setField("useAIEnhancement", v)}
                />
              </div>
            </div>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <Button
        onClick={onGenerate}
        disabled={isGenerating}
        size="lg"
        className="h-12 w-full text-base"
      >
        {isGenerating ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Generating...
          </>
        ) : (
          <>
            <Sparkles className="mr-2 h-5 w-5" />
            Generate Logo
          </>
        )}
      </Button>
    </div>
  );
}
