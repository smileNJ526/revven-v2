import { useEffect, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft, Moon, PenTool, Sun } from "lucide-react";
import { mobileDownloadDataUrl } from "@/lib/mobile-download";
import { VectorForm } from "@/components/v2/vector-generator/VectorForm";
import { VectorPreview } from "@/components/v2/vector-generator/VectorPreview";
import { hexToRgb } from "@/components/v2/vector-generator/constants";
import type { RGB, VectorResult } from "@/components/v2/vector-generator/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function VectorGenerator() {
  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [prompt, setPrompt] = useState("");
  const [imageSize, setImageSize] = useState("square_hd");
  const [colors, setColors] = useState<RGB[]>([]);
  const [newColor, setNewColor] = useState("#3B82F6");
  const [useBackground, setUseBackground] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState("#ffffff");
  const [safety, setSafety] = useState(true);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VectorResult | null>(null);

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

  const pollVectorResult = async (
    requestId: string,
  ): Promise<{ url: string; file_name: string }> => {
    // Recraft V4 Pro can take a few minutes; poll for up to ~5 minutes.
    for (let attempt = 0; attempt < 120; attempt++) {
      await new Promise((resolve) =>
        setTimeout(resolve, attempt < 3 ? 1500 : 2500),
      );

      const { data, error } = await supabase.functions.invoke(
        "check-vector-status",
        { body: { requestId } },
      );

      if (error) throw error;
      if (data?.status === "success" && data?.image?.url) {
        return {
          url: data.image.url,
          file_name: data.image.file_name || "vector.svg",
        };
      }
      if (data?.status === "failed") {
        throw new Error(data.error || "Vector generation failed");
      }
    }

    throw new Error(
      "Vector generation is taking longer than expected. Please try again.",
    );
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

      const { data, error } = await supabase.functions.invoke(
        "generate-vector",
        { body: payload },
      );
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      if (!data?.requestId) throw new Error("Vector generation did not start");

      const image = await pollVectorResult(data.requestId);

      setResult({ url: image.url, file_name: image.file_name });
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
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <PenTool className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">
                Vector Generator
              </h1>
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Generate scalable SVG vectors from text
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsDark((d) => !d)}
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-8">
          <div>
            <VectorForm
              prompt={prompt}
              setPrompt={setPrompt}
              imageSize={imageSize}
              setImageSize={setImageSize}
              colors={colors}
              newColor={newColor}
              setNewColor={setNewColor}
              onAddColor={addColor}
              onRemoveColor={removeColor}
              useBackground={useBackground}
              setUseBackground={setUseBackground}
              backgroundColor={backgroundColor}
              setBackgroundColor={setBackgroundColor}
              safety={safety}
              setSafety={setSafety}
              isDark={isDark}
              loading={loading}
              onGenerate={handleGenerate}
            />
          </div>
          <div className="lg:sticky lg:top-24">
            <VectorPreview
              loading={loading}
              result={result}
              onDownload={handleDownload}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
