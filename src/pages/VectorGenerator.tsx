import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Loader2, Download, Sparkles, Wand2, Plus, X } from "lucide-react";
import { mobileDownloadDataUrl } from "@/lib/mobile-download";

const IMAGE_SIZES = [
  { value: "square_hd", label: "Square HD (1:1)" },
  { value: "square", label: "Square" },
  { value: "landscape_16_9", label: "Landscape (16:9)" },
  { value: "landscape_4_3", label: "Landscape (4:3)" },
  { value: "portrait_16_9", label: "Portrait (9:16)" },
  { value: "portrait_4_3", label: "Portrait (3:4)" },
];

type RGB = { r: number; g: number; b: number };

const hexToRgb = (hex: string): RGB | null => {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim());
  if (!m) return null;
  return { r: parseInt(m[1], 16), g: parseInt(m[2], 16), b: parseInt(m[3], 16) };
};

const rgbToHex = ({ r, g, b }: RGB) =>
  "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");

export default function VectorGenerator() {
  const [prompt, setPrompt] = useState("");
  const [imageSize, setImageSize] = useState("square_hd");
  const [colors, setColors] = useState<RGB[]>([]);
  const [newColor, setNewColor] = useState("#3B82F6");
  const [useBackground, setUseBackground] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [safety, setSafety] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ url: string; file_name: string } | null>(null);

  const addColor = () => {
    const rgb = hexToRgb(newColor);
    if (!rgb) {
      toast.error("Invalid hex color");
      return;
    }
    if (colors.length >= 8) {
      toast.error("Maximum 8 preferred colors");
      return;
    }
    setColors([...colors, rgb]);
  };

  const removeColor = (idx: number) => {
    setColors(colors.filter((_, i) => i !== idx));
  };

  const handleGenerate = async () => {
    if (prompt.trim().length < 3) {
      toast.error("Please enter a prompt (min 3 characters)");
      return;
    }
    setLoading(true);
    setResult(null);
    try {
      const payload: Record<string, unknown> = {
        prompt: prompt.trim(),
        image_size: imageSize,
        colors,
        enable_safety_checker: safety,
      };
      if (useBackground) {
        const bg = hexToRgb(backgroundColor);
        if (bg) payload.background_color = bg;
      }

      const { data, error } = await supabase.functions.invoke("generate-vector", {
        body: payload,
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.image?.url) throw new Error("No vector returned");

      setResult({ url: data.image.url, file_name: data.image.file_name });
      toast.success("Vector generated!");
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Failed to generate vector");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!result) return;
    try {
      const res = await fetch(result.url);
      const blob = await res.blob();
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        mobileDownloadDataUrl(dataUrl, result.file_name || "vector.svg");
      };
      reader.readAsDataURL(blob);
    } catch {
      window.open(result.url, "_blank");
    }
  };

  return (
    <div className="container max-w-6xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl md:text-4xl font-bold flex items-center gap-3">
          <Wand2 className="w-8 h-8 text-primary" />
          Vector Generator
        </h1>
        <p className="text-muted-foreground mt-2">
          Generate scalable SVG vector graphics from text using Recraft V4 Pro.
        </p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Setup</CardTitle>
            <CardDescription>Describe what you want to create</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="prompt">Prompt *</Label>
              <Textarea
                id="prompt"
                placeholder="e.g. a cute character panda with cool clothes, 3d flat color, design"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                rows={4}
                maxLength={2000}
              />
              <p className="text-xs text-muted-foreground">{prompt.length}/2000</p>
            </div>

            <div className="space-y-2">
              <Label>Image Size</Label>
              <Select value={imageSize} onValueChange={setImageSize}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {IMAGE_SIZES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Preferred Colors (optional)</Label>
              <div className="flex gap-2">
                <Input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-16 h-10 p-1"
                />
                <Input
                  type="text"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  placeholder="#3B82F6"
                />
                <Button type="button" variant="outline" onClick={addColor}>
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              {colors.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {colors.map((c, i) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-2 py-1 rounded-md border"
                    >
                      <div
                        className="w-5 h-5 rounded"
                        style={{ backgroundColor: rgbToHex(c) }}
                      />
                      <span className="text-xs font-mono">{rgbToHex(c)}</span>
                      <button
                        onClick={() => removeColor(i)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 rounded-lg border p-4">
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
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    type="text"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-lg border p-4">
              <Label htmlFor="safety" className="cursor-pointer">
                Safety checker
              </Label>
              <Switch id="safety" checked={safety} onCheckedChange={setSafety} />
            </div>

            <Button
              onClick={handleGenerate}
              disabled={loading || prompt.trim().length < 3}
              className="w-full"
              size="lg"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Generating vector...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Generate Vector
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Result</CardTitle>
            <CardDescription>Your generated SVG vector</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="aspect-square rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-3 text-muted-foreground">
                <Loader2 className="w-8 h-8 animate-spin" />
                <p className="text-sm">Creating your vector...</p>
              </div>
            )}
            {!loading && !result && (
              <div className="aspect-square rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Wand2 className="w-10 h-10 opacity-50" />
                <p className="text-sm">Your vector will appear here</p>
              </div>
            )}
            {!loading && result && (
              <div className="space-y-4">
                <div className="aspect-square rounded-lg border bg-white overflow-hidden flex items-center justify-center">
                  <img
                    src={result.url}
                    alt="Generated vector"
                    className="max-w-full max-h-full object-contain"
                  />
                </div>
                <Button onClick={handleDownload} className="w-full" variant="outline">
                  <Download className="w-4 h-4 mr-2" />
                  Download SVG
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
