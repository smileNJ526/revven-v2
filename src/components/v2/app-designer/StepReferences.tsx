import type { ChangeEvent } from "react";
import { ImagePlus, RefreshCw, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { INSPIRATION_LINKS } from "./types";

interface StepReferencesProps {
  referenceImages: string[];
  onUpload: (e: ChangeEvent<HTMLInputElement>, index: number) => void;
  onRemove: (index: number) => void;
  businessNiche: string;
  setBusinessNiche: (value: string) => void;
  businessName: string;
  setBusinessName: (value: string) => void;
  loading: boolean;
  onGenerate: () => void;
}

/** Step 1 — collect three reference screenshots plus the business basics. */
export function StepReferences({
  referenceImages,
  onUpload,
  onRemove,
  businessNiche,
  setBusinessNiche,
  businessName,
  setBusinessName,
  loading,
  onGenerate,
}: StepReferencesProps) {
  const uploadedCount = referenceImages.filter(Boolean).length;
  const canGenerate =
    uploadedCount === 3 &&
    businessNiche.trim() !== "" &&
    businessName.trim() !== "";

  return (
    <Card className="border-border/60 bg-card">
      <CardHeader>
        <CardTitle className="text-lg">Add three reference designs</CardTitle>
        <CardDescription>
          Upload screenshots of three landing pages or apps whose look you love.
          We will blend their style into a hero section for your business.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((index) => {
            const image = referenceImages[index];
            return (
              <div key={index} className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Reference {index + 1}
                </Label>
                <div className="relative aspect-square overflow-hidden rounded-xl border-2 border-dashed border-border transition-colors hover:border-primary/50">
                  {image ? (
                    <>
                      <img
                        src={image}
                        alt={`Reference ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => onRemove(index)}
                        className="absolute right-2 top-2 rounded-full bg-destructive/90 p-1 text-destructive-foreground shadow-sm transition-colors hover:bg-destructive"
                        aria-label={`Remove reference ${index + 1}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 text-center">
                      <ImagePlus className="h-7 w-7 text-muted-foreground" />
                      <span className="px-2 text-xs font-medium text-muted-foreground">
                        Click to upload
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => onUpload(e, index)}
                      />
                    </label>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">
            {uploadedCount} of 3 uploaded
          </span>
          <span aria-hidden="true">&bull;</span>
          <span>Need inspiration?</span>
          {INSPIRATION_LINKS.map((link, i) => (
            <span key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-primary hover:underline"
              >
                {link.label}
              </a>
              {i < INSPIRATION_LINKS.length - 1 && (
                <span aria-hidden="true">,</span>
              )}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="niche">Business niche</Label>
            <Input
              id="niche"
              placeholder="e.g. Real Estate, SaaS, E-commerce"
              value={businessNiche}
              onChange={(e) => setBusinessNiche(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="name">Business name</Label>
            <Input
              id="name"
              placeholder="e.g. Revven"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
            />
          </div>
        </div>

        <Button
          type="button"
          onClick={onGenerate}
          disabled={loading || !canGenerate}
          className="w-full"
          size="lg"
        >
          {loading ? (
            <>
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
              Generating hero section...
            </>
          ) : (
            <>
              <Wand2 className="mr-2 h-4 w-4" />
              Generate hero section
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
