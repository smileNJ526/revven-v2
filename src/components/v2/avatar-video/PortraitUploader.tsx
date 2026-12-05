import type { ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2, Upload } from "lucide-react";
import { StepBadge } from "./StepBadge";

interface PortraitUploaderProps {
  imagePreview: string | null;
  isUploading: boolean;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
}

export function PortraitUploader({
  imagePreview,
  isUploading,
  onUpload,
  onClear,
}: PortraitUploaderProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <StepBadge>1</StepBadge>
          Add a portrait photo
        </CardTitle>
        <CardDescription>
          A clear, front-facing photo works best. This is the face your avatar
          will use.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {imagePreview ? (
          <div className="space-y-3">
            <div className="mx-auto max-w-xs overflow-hidden rounded-lg border border-border bg-muted">
              <img
                src={imagePreview}
                alt="Portrait preview"
                className="aspect-square w-full object-cover"
              />
            </div>
            <Button variant="outline" onClick={onClear} className="w-full">
              Change photo
            </Button>
          </div>
        ) : (
          <label className="group block cursor-pointer">
            <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 p-8 text-center transition-colors group-hover:border-primary">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                {isUploading ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <Upload className="h-6 w-6" />
                )}
              </span>
              <span className="text-sm font-medium text-foreground">
                {isUploading ? "Uploading..." : "Upload a portrait"}
              </span>
              <span className="text-xs text-muted-foreground">
                Clear, front-facing photo works best
              </span>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onUpload}
              disabled={isUploading}
            />
          </label>
        )}
      </CardContent>
    </Card>
  );
}
