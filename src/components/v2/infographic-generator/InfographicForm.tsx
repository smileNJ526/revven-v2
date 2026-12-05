import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { Check, Loader2, Sparkles } from "lucide-react";
import { SIZE_PRESETS, STYLE_CATEGORIES, STYLE_TEMPLATES } from "./constants";

interface InfographicFormProps {
  content: string;
  onContentChange: (value: string) => void;
  selectedStyle: string | null;
  onSelectStyle: (id: string) => void;
  selectedSize: string;
  onSelectSize: (id: string) => void;
  onGenerate: () => void;
  isProcessing: boolean;
  isGenerating: boolean;
}

function StepBadge({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}

export function InfographicForm({
  content,
  onContentChange,
  selectedStyle,
  onSelectStyle,
  selectedSize,
  onSelectSize,
  onGenerate,
  isProcessing,
  isGenerating,
}: InfographicFormProps) {
  const busy = isProcessing || isGenerating;
  const canGenerate = content.trim().length > 0 && !!selectedStyle;

  const nextStepHint = !content.trim()
    ? "Add your content to continue."
    : !selectedStyle
      ? "Choose a style to continue."
      : null;

  return (
    <div className="space-y-6">
      {/* Step 1: Content */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepBadge>1</StepBadge>
            Add your content
          </CardTitle>
          <CardDescription>
            Paste an article, bullet points, or stats. AI pulls out the key
            points for you.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Textarea
            id="infographic-content"
            placeholder="Paste your content here. The AI will extract the key points and turn them into an infographic."
            value={content}
            onChange={(e) => onContentChange(e.target.value)}
            className="min-h-[200px] resize-none text-sm"
          />
          <p className="text-right text-xs text-muted-foreground">
            {content.length.toLocaleString()} characters
          </p>
        </CardContent>
      </Card>

      {/* Step 2: Visual style */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepBadge>2</StepBadge>
            Choose a style
          </CardTitle>
          <CardDescription>
            Pick the visual style for your infographic.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="classic" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              {STYLE_CATEGORIES.map((cat) => (
                <TabsTrigger
                  key={cat.value}
                  value={cat.value}
                  className="px-1 text-xs sm:text-sm"
                >
                  {cat.label}
                </TabsTrigger>
              ))}
            </TabsList>

            {STYLE_CATEGORIES.map((cat) => (
              <TabsContent key={cat.value} value={cat.value} className="mt-4">
                <div className="grid grid-cols-2 gap-3">
                  {STYLE_TEMPLATES[cat.value].map((style) => {
                    const isSelected = selectedStyle === style.id;
                    return (
                      <Button
                        key={style.id}
                        type="button"
                        variant="outline"
                        onClick={() => onSelectStyle(style.id)}
                        aria-pressed={isSelected}
                        className={cn(
                          "relative h-auto flex-col items-stretch gap-0 whitespace-normal rounded-lg border-2 p-2 text-left",
                          isSelected
                            ? "border-primary bg-primary/5 hover:bg-primary/5"
                            : "border-border hover:border-primary/60",
                        )}
                      >
                        {isSelected && (
                          <span className="absolute right-2 top-2 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                        <span className="mb-2 flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                          <img
                            src={style.thumbnail}
                            alt={style.name}
                            loading="lazy"
                            className="h-full w-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                              const parent = e.currentTarget.parentElement;
                              if (
                                parent &&
                                !parent.querySelector(".fallback-text")
                              ) {
                                const fallback = document.createElement("div");
                                fallback.className =
                                  "fallback-text p-2 text-center text-xs text-muted-foreground";
                                fallback.textContent = "Preview pending";
                                parent.appendChild(fallback);
                              }
                            }}
                          />
                        </span>
                        <span className="mb-1 text-sm font-medium text-foreground">
                          {style.name}
                        </span>
                        <span className="line-clamp-2 text-xs font-normal text-muted-foreground">
                          {style.description}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Step 3: Output size */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <StepBadge>3</StepBadge>
            Set the size
          </CardTitle>
          <CardDescription>
            Choose the dimensions that fit where you'll share it.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RadioGroup
            value={selectedSize}
            onValueChange={onSelectSize}
            className="grid gap-2 sm:grid-cols-2"
          >
            {SIZE_PRESETS.map((size) => (
              <Label
                key={size.id}
                htmlFor={`size-${size.id}`}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors hover:border-primary/50",
                  selectedSize === size.id
                    ? "border-primary bg-primary/5"
                    : "border-border",
                )}
              >
                <RadioGroupItem
                  value={size.id}
                  id={`size-${size.id}`}
                  className="mt-0.5"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    {size.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {size.description}
                  </span>
                </span>
              </Label>
            ))}
          </RadioGroup>
        </CardContent>
      </Card>

      {/* Generate */}
      <div className="space-y-2">
        <Button
          onClick={onGenerate}
          disabled={busy || !canGenerate}
          size="lg"
          className="w-full"
        >
          {isProcessing ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Extracting content...
            </>
          ) : isGenerating ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Generating infographic...
            </>
          ) : (
            <>
              <Sparkles className="mr-2 h-5 w-5" />
              Generate infographic
            </>
          )}
        </Button>
        {!busy && nextStepHint && (
          <p className="text-center text-xs text-muted-foreground">
            {nextStepHint}
          </p>
        )}
      </div>
    </div>
  );
}
