import { useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft, Moon, Palette, Sun } from "lucide-react";
import { LogoForm } from "@/components/v2/logo-generator/LogoForm";
import { LogoPreview } from "@/components/v2/logo-generator/LogoPreview";
import { DEFAULT_LOGO_FORM } from "@/components/v2/logo-generator/constants";
import type {
  GeneratedLogo,
  LogoFormState,
} from "@/components/v2/logo-generator/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function LogoGenerator() {
  const navigate = useNavigate();

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [form, setForm] = useState<LogoFormState>(DEFAULT_LOGO_FORM);
  const [generatedLogos, setGeneratedLogos] = useState<GeneratedLogo[]>([]);

  const setField = <K extends keyof LogoFormState>(
    key: K,
    value: LogoFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const generateLogoMutation = useMutation({
    mutationFn: async () => {
      if (!form.companyName || !form.industry || !form.style) {
        throw new Error("Please fill in company name, industry, and style");
      }

      toast.loading("Generating your professional logo...", { id: "logo-gen" });

      const { data, error } = await supabase.functions.invoke("generate-logo", {
        body: {
          companyName: form.companyName,
          industry: form.industry,
          tagline: form.tagline,
          style: form.style,
          primaryColor: form.aiPickColors ? null : form.primaryColor,
          secondaryColor: form.aiPickColors ? null : form.secondaryColor,
          aiPickColors: form.aiPickColors,
          iconStyle: form.iconStyle,
          additionalDetails: form.additionalDetails,
          aspectRatio: form.aspectRatio,
          variationCount: form.variationCount,
          useAIEnhancement: form.useAIEnhancement,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast.dismiss("logo-gen");
      setGeneratedLogos(data.logos || []);
      toast.success(data.message || "Logos generated and saved to My Library!");
    },
    onError: async (error: any) => {
      toast.dismiss("logo-gen");
      console.error("Logo generation error:", error);
      const { extractFriendlyError } = await import("@/utils/friendly-errors");
      const msg = await extractFriendlyError(error, "Logo generation");
      toast.error(msg);
    },
  });

  const handleDownload = async (
    imageUrl: string,
    index: number,
    format: "png" | "svg",
  ) => {
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${form.companyName.replace(/\s+/g, "_")}_logo_${index + 1}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      toast.success(`Logo downloaded as ${format.toUpperCase()}!`);
    } catch {
      toast.error("Failed to download logo");
    }
  };

  const handleEditInCreator = (logoUrl: string) => {
    navigate("/v2/creator", { state: { type: "edit", imageUrl: logoUrl } });
  };

  const handleCreateBrandKit = (logoUrl: string) => {
    const params = new URLSearchParams({
      logo: logoUrl,
      companyName: form.companyName,
      tagline: form.tagline || "",
    });
    navigate(`/v2/tools/brand-kit?${params.toString()}`);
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
              <Palette className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">
                Logo Generator
              </h1>
              <p className="hidden text-xs font-medium text-muted-foreground sm:block">
                Create professional, on-brand logos with AI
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
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-7">
            <LogoForm
              form={form}
              setField={setField}
              isDark={isDark}
              isGenerating={generateLogoMutation.isPending}
              onGenerate={() => generateLogoMutation.mutate()}
            />
          </div>
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            <LogoPreview
              logos={generatedLogos}
              isGenerating={generateLogoMutation.isPending}
              variationCount={form.variationCount}
              onDownload={handleDownload}
              onRegenerate={() => generateLogoMutation.mutate()}
              onEditInCreator={handleEditInCreator}
              onCreateBrandKit={handleCreateBrandKit}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
