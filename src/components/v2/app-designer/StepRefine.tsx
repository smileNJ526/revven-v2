import { ArrowLeft, Copy, Download, RefreshCw, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StepRefineProps {
  generatedImage: string;
  laptopMockup: string | null;
  mockupLoading: boolean;
  additionalContext: string;
  setAdditionalContext: (value: string) => void;
  loading: boolean;
  onGenerateMockup: () => void;
  onDownloadMockup: (format: "png" | "jpg") => void;
  onCopyMockup: () => void;
  onRedoWithContext: () => void;
  onGeneratePrompt: () => void;
  onBack: () => void;
}

/** Step 2 — review the generated hero, optionally add a mockup, then refine. */
export function StepRefine({
  generatedImage,
  laptopMockup,
  mockupLoading,
  additionalContext,
  setAdditionalContext,
  loading,
  onGenerateMockup,
  onDownloadMockup,
  onCopyMockup,
  onRedoWithContext,
  onGeneratePrompt,
  onBack,
}: StepRefineProps) {
  return (
    <Card className="border-border/60 bg-card">
      <CardHeader>
        <CardTitle className="text-lg">Review and refine</CardTitle>
        <CardDescription>
          Here is your generated hero section. Add a note to regenerate it, drop
          it into a laptop mockup, or continue to the build prompt.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">
              Hero design
            </Label>
            <div className="overflow-hidden rounded-xl border border-border">
              <img
                src={generatedImage}
                alt="Generated hero section"
                className="aspect-video w-full object-cover"
              />
            </div>
          </div>

          {laptopMockup && (
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Laptop mockup
              </Label>
              <div className="overflow-hidden rounded-xl border border-border bg-muted">
                <img
                  src={laptopMockup}
                  alt="Laptop mockup"
                  className="aspect-video w-full object-cover"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  onClick={() => onDownloadMockup("png")}
                  variant="outline"
                  size="sm"
                >
                  <Download className="mr-2 h-4 w-4" />
                  PNG
                </Button>
                <Button
                  type="button"
                  onClick={() => onDownloadMockup("jpg")}
                  variant="outline"
                  size="sm"
                >
                  <Download className="mr-2 h-4 w-4" />
                  JPG
                </Button>
                <Button
                  type="button"
                  onClick={onCopyMockup}
                  variant="outline"
                  size="sm"
                  className="col-span-2"
                >
                  <Copy className="mr-2 h-4 w-4" />
                  Copy to clipboard
                </Button>
              </div>
            </div>
          )}
        </div>

        {!laptopMockup && (
          <Button
            type="button"
            onClick={onGenerateMockup}
            disabled={mockupLoading}
            variant="outline"
            className="w-full"
          >
            {mockupLoading ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Creating mockup...
              </>
            ) : (
              <>
                <Wand2 className="mr-2 h-4 w-4" />
                Generate laptop mockup
              </>
            )}
          </Button>
        )}

        <div className="space-y-2">
          <Label htmlFor="context">Refine the design (optional)</Label>
          <Textarea
            id="context"
            placeholder="Describe any changes, e.g. use a darker palette, or add a pricing section..."
            value={additionalContext}
            onChange={(e) => setAdditionalContext(e.target.value)}
            rows={3}
          />
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="ghost"
            onClick={onBack}
            className="sm:mr-auto"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Button>
          <Button
            type="button"
            onClick={onRedoWithContext}
            disabled={loading || !additionalContext.trim()}
            variant="outline"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Regenerate with note
          </Button>
          <Button type="button" onClick={onGeneratePrompt} disabled={loading}>
            {loading ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Generate prompt
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
