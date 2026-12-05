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
import { ChevronDown, Loader2, Plus, Sparkles, X } from "lucide-react";
import { IMAGE_SIZES, rgbToHex } from "./constants";
import type { RGB } from "./types";

interface VectorFormProps {
  prompt: string;
  setPrompt: (v: string) => void;
  imageSize: string;
  setImageSize: (v: string) => void;
  colors: RGB[];
  newColor: string;
  setNewColor: (v: string) => void;
  onAddColor: () => void;
  onRemoveColor: (idx: number) => void;
  useBackground: boolean;
  setUseBackground: (v: boolean) => void;
  backgroundColor: string;
  setBackgroundColor: (v: string) => void;
  safety: boolean;
  setSafety: (v: boolean) => void;
  isDark: boolean;
  loading: boolean;
  onGenerate: () => void;
}

export function VectorForm({
  prompt,
  setPrompt,
  imageSize,
  setImageSize,
  colors,
  newColor,
  setNewColor,
  onAddColor,
  onRemoveColor,
  useBackground,
  setUseBackground,
  backgroundColor,
  setBackgroundColor,
  safety,
  setSafety,
  isDark,
  loading,
  onGenerate,
}: VectorFormProps) {
  // Portal content (SelectContent) renders outside the themed root, so it must
  // carry the v2-theme class itself to pick up tokens and dark mode.
  const portalTheme = cn("v2-theme", isDark && "dark");

  return (
    <div className="space-y-6">
      {/* Essentials */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Describe your vector</CardTitle>
          <CardDescription>
            Write a prompt and pick a size to get started.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="prompt">
              Prompt <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="prompt"
              placeholder="e.g. a cute panda character in cool clothes, 3d flat color, vector design"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={5}
              maxLength={2000}
            />
            <p className="text-right text-xs text-muted-foreground">
              {prompt.length}/2000
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="image-size">Image size</Label>
            <Select value={imageSize} onValueChange={setImageSize}>
              <SelectTrigger id="image-size">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalTheme}>
                {IMAGE_SIZES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Colors & options */}
      <Collapsible>
        <Card>
          <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 p-6 text-left">
            <span className="flex flex-col gap-1">
              <span className="text-base font-semibold leading-none text-foreground">
                Colors &amp; options
              </span>
              <span className="text-sm text-muted-foreground">
                Preferred palette, background, and safety checker.
              </span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="space-y-5 px-6 pb-6">
              {/* Preferred colors */}
              <div className="space-y-2">
                <Label>Preferred colors (optional)</Label>
                <p className="text-xs text-muted-foreground">
                  Guide the palette with up to 8 colors.
                </p>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="h-10 w-14 shrink-0 cursor-pointer p-1"
                    aria-label="Pick a color"
                  />
                  <Input
                    type="text"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    placeholder="#3B82F6"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onAddColor}
                    className="shrink-0"
                    aria-label="Add color"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {colors.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {colors.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-2 rounded-md border border-border py-1 pl-2 pr-1"
                      >
                        <div
                          className="h-5 w-5 rounded"
                          style={{ backgroundColor: rgbToHex(c) }}
                        />
                        <span className="font-mono text-xs">{rgbToHex(c)}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => onRemoveColor(i)}
                          className="h-6 w-6 text-muted-foreground hover:text-foreground"
                          aria-label={`Remove ${rgbToHex(c)}`}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Background color */}
              <div className="space-y-3 rounded-lg border border-border p-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="bg-toggle" className="cursor-pointer">
                    Set background color
                  </Label>
                  <Switch
                    id="bg-toggle"
                    checked={useBackground}
                    onCheckedChange={setUseBackground}
                  />
                </div>
                {useBackground && (
                  <div className="flex gap-2">
                    <Input
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="h-10 w-14 shrink-0 cursor-pointer p-1"
                      aria-label="Pick a background color"
                    />
                    <Input
                      type="text"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      placeholder="#ffffff"
                      className="flex-1"
                    />
                  </div>
                )}
              </div>

              {/* Safety checker */}
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
                <div className="space-y-0.5">
                  <Label htmlFor="safety" className="cursor-pointer">
                    Safety checker
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Filters potentially unsafe content.
                  </p>
                </div>
                <Switch
                  id="safety"
                  checked={safety}
                  onCheckedChange={setSafety}
                />
              </div>
            </div>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      <Button
        onClick={onGenerate}
        disabled={loading || prompt.trim().length < 3}
        size="lg"
        className="h-12 w-full text-base"
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Generating vector...
          </>
        ) : (
          <>
            <Sparkles className="mr-2 h-5 w-5" />
            Generate Vector
          </>
        )}
      </Button>
    </div>
  );
}
