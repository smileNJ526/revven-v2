import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useV2PortalClass } from "@/hooks/v2-theme";

export interface BrandSettings {
  primaryColor: string;
  secondaryColor: string;
  fontStyle: string;
  layoutDensity: string;
  ctaButtonStyle: string;
}

interface BrandCustomizationProps {
  settings: BrandSettings;
  onChange: (settings: BrandSettings) => void;
  useAutoColors: boolean;
  onAutoColorsChange: (useAuto: boolean) => void;
  templateName?: string;
}

const fontStyles = [
  "Modern Sans",
  "Classic Serif",
  "Bold Display",
  "Clean Minimal"
];

const buttonStyles = [
  { value: "rounded", label: "Rounded", class: "rounded-sm" },
  { value: "sharp", label: "Sharp", class: "rounded-none" },
  { value: "pill", label: "Pill", class: "rounded-full" },
  { value: "soft", label: "Soft", class: "rounded-sm" }
];

const densityValues: Record<string, string> = {
  "Compact": "compact",
  "Balanced": "balanced",
  "Spacious": "spacious"
};

export function BrandCustomization({ 
  settings, 
  onChange, 
  useAutoColors, 
  onAutoColorsChange,
  templateName 
}: BrandCustomizationProps) {
  const portalClass = useV2PortalClass();
  const selectedButtonStyle = buttonStyles.find(s => s.value === settings.ctaButtonStyle) || buttonStyles[0];

  return (
    <Card className="p-6 space-y-6">
      <div>
        <h3 className="text-lg font-semibold mb-2">Brand Customization</h3>
        <p className="text-sm text-muted-foreground">
          Customize colors, fonts, and layout to match your brand
        </p>
      </div>

      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
        <div className="flex-1">
          <Label htmlFor="auto-colors" className="text-sm font-medium">
            Use Template Defaults
          </Label>
          <p className="text-xs text-muted-foreground mt-1">
            {useAutoColors 
              ? `Using ${templateName || "template"} default colors` 
              : "Customize colors manually"}
          </p>
        </div>
        <Switch
          id="auto-colors"
          checked={useAutoColors}
          onCheckedChange={onAutoColorsChange}
        />
      </div>

      {!useAutoColors && (
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="primaryColor">Primary Color</Label>
            <div className="flex gap-2">
              <Input
                id="primaryColor"
                type="color"
                value={settings.primaryColor}
                onChange={(e) => onChange({ ...settings, primaryColor: e.target.value })}
                className="w-16 h-10 cursor-pointer"
              />
              <Input
                type="text"
                value={settings.primaryColor}
                onChange={(e) => onChange({ ...settings, primaryColor: e.target.value })}
                placeholder="#000000"
                className="flex-1"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="secondaryColor">Secondary Color</Label>
            <div className="flex gap-2">
              <Input
                id="secondaryColor"
                type="color"
                value={settings.secondaryColor}
                onChange={(e) => onChange({ ...settings, secondaryColor: e.target.value })}
                className="w-16 h-10 cursor-pointer"
              />
              <Input
                type="text"
                value={settings.secondaryColor}
                onChange={(e) => onChange({ ...settings, secondaryColor: e.target.value })}
                placeholder="#000000"
                className="flex-1"
              />
            </div>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label>Font Style</Label>
        <Select value={settings.fontStyle} onValueChange={(value) => onChange({ ...settings, fontStyle: value })}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className={portalClass}>
            {fontStyles.map((font) => (
              <SelectItem key={font} value={font}>
                {font}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Layout Density</Label>
        <div className="pt-2">
          <Slider
            value={[Object.keys(densityValues).indexOf(settings.layoutDensity)]}
            onValueChange={(value) => {
              const density = Object.keys(densityValues)[value[0]];
              onChange({ ...settings, layoutDensity: density });
            }}
            max={2}
            step={1}
            className="w-full"
          />
          <div className="flex justify-between mt-2 text-xs text-muted-foreground">
            <span>Compact</span>
            <span>Balanced</span>
            <span>Spacious</span>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label>CTA Button Style</Label>
        <div className="grid grid-cols-4 gap-2">
          {buttonStyles.map((style) => (
            <Button
              key={style.value}
              variant={settings.ctaButtonStyle === style.value ? "default" : "outline"}
              onClick={() => onChange({ ...settings, ctaButtonStyle: style.value })}
              className={cn("text-xs", style.class)}
            >
              {style.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Button Preview</Label>
        <Button
          className={cn(
            "w-full",
            selectedButtonStyle.class
          )}
          style={{
            backgroundColor: settings.primaryColor,
            color: 'white'
          }}
        >
          Get Started Now
        </Button>
      </div>
    </Card>
  );
}
