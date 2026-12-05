import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";
import { StepBadge } from "./StepBadge";
import type { MorphStyle } from "./types";

interface StylePickerProps {
  styles: MorphStyle[];
  stylesLoading: boolean;
  hasImage: boolean;
  selectedStyle: string | null;
  isTransforming: boolean;
  onSelectStyle: (style: MorphStyle) => void;
}

export function StylePicker({
  styles,
  stylesLoading,
  hasImage,
  selectedStyle,
  isTransforming,
  onSelectStyle,
}: StylePickerProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <StepBadge>2</StepBadge>
          Pick a style
        </CardTitle>
        <CardDescription>
          Tap a style to instantly transform your photo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasImage ? (
          <div className="flex min-h-[140px] items-center justify-center rounded-lg border border-dashed border-border px-6 text-center">
            <p className="text-sm text-muted-foreground">
              Upload a photo first to choose a style.
            </p>
          </div>
        ) : stylesLoading ? (
          <div className="flex min-h-[140px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : styles.length === 0 ? (
          <div className="flex min-h-[140px] items-center justify-center rounded-lg border border-dashed border-border px-6 text-center">
            <p className="text-sm text-muted-foreground">
              No styles available at the moment.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {styles.map((style) => {
              const isActive = selectedStyle === style.id;
              const isBusyTile = isActive && isTransforming;
              return (
                <Button
                  key={style.id}
                  type="button"
                  variant="outline"
                  disabled={isTransforming}
                  onClick={() => onSelectStyle(style)}
                  aria-pressed={isActive}
                  className={cn(
                    "relative h-auto flex-col items-stretch gap-0 overflow-hidden whitespace-normal rounded-lg border-2 p-0 text-left",
                    isActive
                      ? "border-primary"
                      : "border-border hover:border-primary/60",
                  )}
                >
                  <span className="relative flex aspect-square items-center justify-center overflow-hidden bg-muted">
                    <img
                      src={style.thumbnail}
                      alt={style.name}
                      loading="lazy"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                        const parent = e.currentTarget.parentElement;
                        if (parent && !parent.querySelector(".fallback-text")) {
                          const fallback = document.createElement("div");
                          fallback.className =
                            "fallback-text p-2 text-center text-xs text-muted-foreground";
                          fallback.textContent = "Preview pending";
                          parent.appendChild(fallback);
                        }
                      }}
                    />
                    {isBusyTile && (
                      <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-background/70 text-primary">
                        <Loader2 className="h-5 w-5 animate-spin" />
                        <span className="text-xs font-medium">
                          Transforming...
                        </span>
                      </span>
                    )}
                  </span>
                  <span className="p-2 text-sm font-medium text-foreground">
                    {style.name}
                  </span>
                </Button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
