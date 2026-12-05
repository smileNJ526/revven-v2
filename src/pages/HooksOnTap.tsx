import { useState } from "react";
import { Navigation } from "@/components/Navigation";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Copy, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

type Hook = {
  text: string;
  type: string;
  score: number;
  ctrPotential: number;
  explanation: string;
};

export default function HooksOnTap() {
  const [product, setProduct] = useState("");
  const [audience, setAudience] = useState("");
  const [benefits, setBenefits] = useState("");
  const [painPoints, setPainPoints] = useState("");
  const [uniqueMechanism, setUniqueMechanism] = useState("");
  const [urgency, setUrgency] = useState("medium");
  const [hooks, setHooks] = useState<Hook[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  const { data: profile } = useUserProfile();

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
      toast.error("Please fill in at least Product and Target Audience");
      return;
    }

    setIsLoading(true);
    setHooks([]);

    try {
      const prompt = `
Product: ${product}
Target Audience: ${audience}
${benefits ? `Key Benefits: ${benefits}` : ''}
${painPoints ? `Pain Points: ${painPoints}` : ''}
${uniqueMechanism ? `Unique Mechanism: ${uniqueMechanism}` : ''}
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
        toast.error(data.error);
        return;
      }

      // Parse JSON response - handle both raw JSON and markdown-wrapped JSON
      try {
        let content = data.content.trim();
        
        // Remove markdown code blocks if present
        if (content.startsWith('```')) {
          content = content.replace(/```(?:json)?\n?/g, '').trim();
        }
        
        const parsedHooks = JSON.parse(content);
        
        // Validate the parsed data is an array
        if (!Array.isArray(parsedHooks)) {
          throw new Error("Response is not an array");
        }
        
        setHooks(parsedHooks);
        toast.success("Generated 10 marketing hooks!");
      } catch (parseError) {
        console.error("Parse error:", parseError, "Content:", data.content);
        toast.error("Failed to parse hooks. Please try again.");
      }
    } catch (error) {
      console.error("Generation error:", error);
      toast.error("Failed to generate hooks. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const copyHook = async (text: string, index: number) => {
    await navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    toast.success("Hook copied to clipboard!");
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  if (!profile?.is_elite && !profile?.is_beast) {
    return (
      <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <Alert>
            <AlertDescription>
              Tools are available for Pro members only.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="max-w-6xl mx-auto">
          <Card className="glass-card mb-6">
            <CardHeader>
              <CardTitle className="flex items-center gap-4">
                <img
                  src={`/hooks-on-tap-thumbnail.png?v=${Date.now()}`}
                  alt="Hooks On Tap"
                  className="w-16 h-16 object-cover rounded-sm"
                />
                <div className="flex-1">
                  <h2>Hooks On Tap</h2>
                  <CardDescription className="mt-2">
                    Generate high-converting marketing hooks that drive clicks and conversions
                  </CardDescription>
                </div>
              </CardTitle>
            </CardHeader>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Input Form */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Hook Generator Input</CardTitle>
                <CardDescription>
                  Fill in your product details to generate compelling marketing hooks
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="product">Product *</Label>
                  <Input
                    id="product"
                    placeholder="e.g., AI-powered email marketing platform"
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="audience">Target Audience *</Label>
                  <Input
                    id="audience"
                    placeholder="e.g., Small business owners, SaaS founders"
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="benefits">Key Benefits (Optional)</Label>
                  <Textarea
                    id="benefits"
                    placeholder="e.g., Saves 10 hours per week, increases conversion by 35%"
                    value={benefits}
                    onChange={(e) => setBenefits(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="painPoints">Pain Points (Optional)</Label>
                  <Textarea
                    id="painPoints"
                    placeholder="e.g., Wasting time on manual email campaigns, low open rates"
                    value={painPoints}
                    onChange={(e) => setPainPoints(e.target.value)}
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="mechanism">Unique Mechanism (Optional)</Label>
                  <Input
                    id="mechanism"
                    placeholder="e.g., Proprietary AI algorithm trained on 10M campaigns"
                    value={uniqueMechanism}
                    onChange={(e) => setUniqueMechanism(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="urgency">Urgency Level</Label>
                  <Select value={urgency} onValueChange={setUrgency}>
                    <SelectTrigger id="urgency">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  onClick={handleGenerate}
                  disabled={isLoading || !product.trim() || !audience.trim()}
                  className="w-full btn-glow"
                  size="lg"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating Hooks...
                    </>
                  ) : (
                    "Generate 10 Hooks"
                  )}
                </Button>
              </CardContent>
            </Card>

            {/* Results */}
            <Card className="glass-card">
              <CardHeader>
                <CardTitle>Generated Hooks</CardTitle>
                <CardDescription>
                  Click any hook to copy it to your clipboard
                </CardDescription>
              </CardHeader>
              <CardContent>
                {hooks.length === 0 && !isLoading ? (
                  <div className="flex items-center justify-center min-h-[400px] text-muted-foreground">
                    <p>Your generated hooks will appear here</p>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-[600px] overflow-y-auto">
                    {hooks.map((hook, index) => (
                      <div
                        key={index}
                        onClick={() => copyHook(hook.text, index)}
                        className="p-4 rounded-sm bg-muted/50 hover:bg-muted transition-colors cursor-pointer group"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1">
                            <p className="font-medium mb-2">{hook.text}</p>
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              <span className="bg-primary/10 px-2 py-1 rounded">
                                {hook.type}
                              </span>
                              <span className="bg-primary/10 px-2 py-1 rounded">
                                Score: {hook.score}/10
                              </span>
                              <span className="bg-primary/10 px-2 py-1 rounded">
                                CTR: {hook.ctrPotential}%
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-2">
                              {hook.explanation}
                            </p>
                          </div>
                          {copiedIndex === index ? (
                            <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
                          ) : (
                            <Copy className="h-5 w-5 text-muted-foreground group-hover:text-primary flex-shrink-0" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
