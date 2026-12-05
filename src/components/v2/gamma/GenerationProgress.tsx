import { Loader2, Sparkles, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface GenerationProgressProps {
  phrase: string;
  onCancel: () => void;
}

export function GenerationProgress({
  phrase,
  onCancel,
}: GenerationProgressProps) {
  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardContent className="py-12">
        <div className="flex flex-col items-center justify-center space-y-6 text-center">
          <div className="relative">
            <Loader2 className="h-14 w-14 animate-spin text-primary" />
            <Sparkles className="absolute right-0 top-0 h-6 w-6 animate-pulse text-primary" />
          </div>

          <div className="space-y-2">
            <h3 className="text-xl font-semibold text-foreground">{phrase}</h3>
            <p className="text-sm text-muted-foreground">
              This usually takes 2-5 minutes. Sit tight while we craft your
              presentation.
            </p>
          </div>

          <div className="flex gap-2">
            <span
              className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary"
              style={{ animationDelay: "0s" }}
            />
            <span
              className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary/70"
              style={{ animationDelay: "0.2s" }}
            />
            <span
              className="h-2.5 w-2.5 animate-bounce rounded-full bg-primary"
              style={{ animationDelay: "0.4s" }}
            />
          </div>

          <Button variant="outline" onClick={onCancel}>
            <XCircle className="mr-2 h-4 w-4" />
            Cancel & continue working
          </Button>
          <p className="max-w-sm text-xs text-muted-foreground">
            Cancelling won't stop the generation. If it completes, you'll find it
            in "Recent presentations" above.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
