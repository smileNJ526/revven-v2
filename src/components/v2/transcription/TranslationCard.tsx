import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Copy, Download, Languages, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { TARGET_LANGUAGES } from "./types";

interface TranslationCardProps {
  isDark: boolean;
  targetLanguage: string;
  onTargetLanguageChange: (value: string) => void;
  translatedText: string;
  onTranslatedTextChange: (value: string) => void;
  isTranslating: boolean;
  onTranslate: () => void;
  onCopy: () => void;
  onDownload: () => void;
}

export function TranslationCard({
  isDark,
  targetLanguage,
  onTargetLanguageChange,
  translatedText,
  onTranslatedTextChange,
  isTranslating,
  onTranslate,
  onCopy,
  onDownload,
}: TranslationCardProps) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
      <div className="flex items-center gap-2 border-b border-border/40 bg-muted/30 px-5 py-4">
        <Languages className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold tracking-wide text-foreground">
          Translate
        </h2>
      </div>

      <div className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-2">
            <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Target language
            </Label>
            <Select
              value={targetLanguage}
              onValueChange={onTargetLanguageChange}
              disabled={isTranslating}
            >
              <SelectTrigger className="h-10 bg-background shadow-sm">
                <SelectValue placeholder="Select language" />
              </SelectTrigger>
              <SelectContent className={cn("v2-theme", isDark && "dark")}>
                {TARGET_LANGUAGES.map((lang) => (
                  <SelectItem key={lang} value={lang}>
                    {lang}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={onTranslate}
            disabled={isTranslating}
            className="sm:w-auto"
          >
            {isTranslating ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Translating…
              </>
            ) : (
              <>
                <Languages className="mr-2 h-4 w-4" /> Translate
              </>
            )}
          </Button>
        </div>

        {translatedText && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {targetLanguage}
              </Label>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onCopy}
                  className="h-8 bg-background"
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDownload}
                  className="h-8 bg-background"
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" /> Download
                </Button>
              </div>
            </div>
            <Textarea
              value={translatedText}
              onChange={(e) => onTranslatedTextChange(e.target.value)}
              className="min-h-[200px] resize-y bg-background text-sm leading-relaxed"
              placeholder="Translation will appear here…"
            />
          </div>
        )}
      </div>
    </div>
  );
}
