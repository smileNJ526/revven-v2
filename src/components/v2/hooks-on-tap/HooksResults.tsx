import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, Copy, Loader2, Sparkles } from "lucide-react";
import type { Hook } from "./types";

interface HooksResultsProps {
  hooks: Hook[];
  isLoading: boolean;
  copiedIndex: number | null;
  onCopy: (text: string, index: number) => void;
  onCopyAll: () => void;
}

export function HooksResults({
  hooks,
  isLoading,
  copiedIndex,
  onCopy,
  onCopyAll,
}: HooksResultsProps) {
  const hasHooks = hooks.length > 0;

  return (
    <Card className="border-border/60">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1.5">
          <CardTitle className="text-lg">Generated hooks</CardTitle>
          <CardDescription>
            {hasHooks
              ? "Click any hook to copy it to your clipboard."
              : "Your 10 marketing hooks will appear here."}
          </CardDescription>
        </div>
        {hasHooks ? (
          <Button
            variant="outline"
            size="sm"
            onClick={onCopyAll}
            className="shrink-0"
          >
            <Copy className="mr-2 h-4 w-4" />
            Copy all
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <p className="text-sm">Generating hooks...</p>
          </div>
        ) : !hasHooks ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/20 px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="mt-5 text-base font-semibold text-foreground">
              Your hooks will appear here
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Fill in your offer and generate 10 high-converting hooks, each with
              a type, a score, and its click-through potential.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {hooks.map((hook, index) => {
              const copied = copiedIndex === index;
              return (
                <div
                  key={index}
                  role="button"
                  tabIndex={0}
                  onClick={() => onCopy(hook.text, index)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onCopy(hook.text, index);
                    }
                  }}
                  className="group cursor-pointer rounded-xl border border-border/60 bg-card p-4 transition-colors hover:border-primary/40 hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label={`Copy hook: ${hook.text}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug text-foreground">
                          {hook.text}
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {hook.type ? (
                            <Badge variant="secondary" className="font-normal">
                              {hook.type}
                            </Badge>
                          ) : null}
                          <Badge variant="outline" className="font-normal">
                            Score: {hook.score}/10
                          </Badge>
                          <Badge variant="outline" className="font-normal">
                            CTR: {hook.ctrPotential}%
                          </Badge>
                        </div>
                        {hook.explanation ? (
                          <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                            {hook.explanation}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span className="shrink-0 text-muted-foreground group-hover:text-primary">
                      {copied ? (
                        <Check className="h-5 w-5 text-primary" />
                      ) : (
                        <Copy className="h-5 w-5" />
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
