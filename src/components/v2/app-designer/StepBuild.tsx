import { ArrowLeft, Copy, RefreshCw, Save, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StepBuildProps {
  designPrompt: string;
  saving: boolean;
  loading: boolean;
  creating: boolean;
  onCopyPrompt: () => void;
  onSave: () => void;
  onCreateApp: () => void;
  onBack: () => void;
}

/** Step 3 — review the generated prompt, save it, or build the Lovable app. */
export function StepBuild({
  designPrompt,
  saving,
  loading,
  creating,
  onCopyPrompt,
  onSave,
  onCreateApp,
  onBack,
}: StepBuildProps) {
  if (creating) {
    return (
      <Card className="border-border/60 bg-card">
        <CardContent className="flex flex-col items-center gap-4 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <RefreshCw className="h-7 w-7 animate-spin" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-semibold">Creating your app</h3>
            <p className="mx-auto max-w-md text-sm text-muted-foreground">
              This can take up to a couple of minutes while your app is
              generated. Check your Lovable dashboard once it is ready.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/60 bg-card">
      <CardHeader>
        <CardTitle className="text-lg">Your design prompt</CardTitle>
        <CardDescription>
          Review the generated prompt, save it to My Prompts, or build the app
          straight away.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="relative rounded-xl border border-border bg-muted/50 p-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onCopyPrompt}
            className="absolute right-2 top-2 h-8 w-8 text-muted-foreground hover:text-foreground"
            aria-label="Copy prompt"
          >
            <Copy className="h-4 w-4" />
          </Button>
          <pre className="whitespace-pre-wrap pr-8 font-mono text-sm leading-relaxed text-foreground">
            {designPrompt}
          </pre>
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
            onClick={onSave}
            disabled={saving}
            variant="outline"
          >
            {saving ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Save to My Prompts
              </>
            )}
          </Button>
          <Button type="button" onClick={onCreateApp} disabled={loading}>
            {loading ? (
              <>
                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                Creating app...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-4 w-4" />
                Create Lovable app
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
