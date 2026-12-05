import type { ChangeEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Camera, Upload } from "lucide-react";
import { StepBadge } from "./StepBadge";

interface MorphUploaderProps {
  uploadedImage: string | null;
  onUpload: (e: ChangeEvent<HTMLInputElement>) => void;
  onReset: () => void;
}

export function MorphUploader({
  uploadedImage,
  onUpload,
  onReset,
}: MorphUploaderProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <StepBadge>1</StepBadge>
          Add your photo
        </CardTitle>
        <CardDescription>
          Use a clear, well-lit selfie for the best results. Max file size 10MB.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!uploadedImage ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="group cursor-pointer">
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-primary/40 bg-primary/5 p-6 text-center transition-colors group-hover:border-primary">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Camera className="h-6 w-6" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Take a photo
                </span>
                <span className="text-xs text-muted-foreground">
                  Use your camera to snap a selfie
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                capture="user"
                className="hidden"
                onChange={onUpload}
              />
            </label>

            <label className="group cursor-pointer">
              <div className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border p-6 text-center transition-colors group-hover:border-primary/60">
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <Upload className="h-6 w-6" />
                </span>
                <span className="text-sm font-medium text-foreground">
                  Upload from gallery
                </span>
                <span className="text-xs text-muted-foreground">
                  Select an existing photo
                </span>
              </div>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={onUpload}
              />
            </label>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="mx-auto max-w-xs overflow-hidden rounded-lg border border-border bg-muted">
              <img
                src={uploadedImage}
                alt="Uploaded selfie"
                className="h-full w-full object-contain"
              />
            </div>
            <Button variant="outline" onClick={onReset} className="w-full">
              Upload a different photo
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
