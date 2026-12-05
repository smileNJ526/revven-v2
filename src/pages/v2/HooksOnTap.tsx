import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ArrowLeft, Magnet, Moon, Sun, Loader2, Lock } from "lucide-react";
import { HookForm } from "@/components/v2/hooks-on-tap/HookForm";
import { HooksResults } from "@/components/v2/hooks-on-tap/HooksResults";
import type { Hook } from "@/components/v2/hooks-on-tap/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function HooksOnTap() {
  const { toast } = useToast();

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  const [product, setProduct] = useState("");
  const [audience, setAudience] = useState("");
  const [benefits, setBenefits] = useState("");
  const [painPoints, setPainPoints] = useState("");
  const [uniqueMechanism, setUniqueMechanism] = useState("");
  const [urgency, setUrgency] = useState("medium");
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const { data: profile, isLoading: profileLoading } = useUserProfile();

  const { data: tool } = useQuery({
    queryKey: ["hooks-on-tap-tool"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("tools")
        .select("*")
        .eq("title", "Hooks On Tap")
        .eq("is_active", true)
        .single();

      if (error) throw error;
      return data;
    },
  });

  const handleGenerate = async () => {
    if (!product.trim() || !audience.trim()) {
      toast({
        title: "Missing details",
        description: "Please fill in at least Product and Target Audience.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    setHooks([]);

    try {
      const prompt = `
Product: ${product}
Target Audience: ${audience}
${benefits ? `Key Benefits: ${benefits}` : ""}
${painPoints ? `Pain Points: ${painPoints}` : ""}
${uniqueMechanism ? `Unique Mechanism: ${uniqueMechanism}` : ""}
Urgency Level: ${urgency}

Generate 10 high-converting marketing hooks for this product. Return ONLY valid JSON array, no markdown or explanation. Each hook should have: text, type, score (1-10), ctrPotential (percentage), and explanation.
`;

      const { data, error } = await supabase.functions.invoke("tool-chat", {
        body: {
          messages: [{ role: "user", content: prompt }],
          systemPrompt: tool?.system_prompt,
          model: "claude-sonnet-4-5",
        },
      });

      if (error) throw error;

      if (data.error) {
        toast({
          title: "Generation failed",
          description: data.error,
          variant: "destructive",
        });
        return;
      }

      // Parse JSON response - handle both raw JSON and markdown-wrapped JSON
      try {
        let content = data.content.trim();

        // Remove markdown code blocks if present
        if (content.startsWith("```")) {
          content = content.replace(/```(?:json)?\n?/g, "").trim();
        }

        const parsedHooks = JSON.parse(content);

        // Validate the parsed data is an array
        if (!Array.isArray(parsedHooks)) {
          throw new Error("Response is not an array");
        }

        setHooks(parsedHooks as Hook[]);
        toast({ title: "Generated 10 marketing hooks" });
      } catch (parseError) {
        console.error("Parse error:", parseError, "Content:", data.content);
        toast({
          title: "Could not read the hooks",
          description: "Failed to parse hooks. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast({
        title: "Generation failed",
        description: "Failed to generate hooks. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const copyHook = async (text: string, index: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast({ title: "Hook copied to clipboard" });
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handleCopyAll = async () => {
    const all = hooks.map((h) => h.text).join("\n");
    await navigator.clipboard.writeText(all);
    toast({ title: "All hooks copied to clipboard" });
  };

  const isPro = Boolean(profile?.is_elite || profile?.is_beast);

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
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Magnet className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] leading-tight text-foreground">
                Hooks On Tap
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                High-converting marketing hooks on demand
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
        {profileLoading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !isPro ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Pro members only
            </h2>
            <p className="mt-2 mb-6 text-sm leading-relaxed text-muted-foreground">
              Tools are available for Pro members. Upgrade your plan to start
              generating hooks.
            </p>
            <Button asChild variant="outline">
              <Link to="/v2/tools">Back to Tools</Link>
            </Button>
          </div>
        ) : (
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:sticky lg:top-28 lg:col-span-5">
              <HookForm
                product={product}
                setProduct={setProduct}
                audience={audience}
                setAudience={setAudience}
                benefits={benefits}
                setBenefits={setBenefits}
                painPoints={painPoints}
                setPainPoints={setPainPoints}
                uniqueMechanism={uniqueMechanism}
                setUniqueMechanism={setUniqueMechanism}
                urgency={urgency}
                setUrgency={setUrgency}
                isLoading={isLoading}
                hasResults={hooks.length > 0}
                onGenerate={handleGenerate}
                isDark={isDark}
              />
            </div>
            <div className="lg:col-span-7">
              <HooksResults
                hooks={hooks}
                isLoading={isLoading}
                copiedIndex={copiedIndex}
                onCopy={copyHook}
                onCopyAll={handleCopyAll}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
