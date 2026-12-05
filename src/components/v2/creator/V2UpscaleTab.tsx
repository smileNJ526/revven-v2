import { useEffect, useRef, useState } from "react";
import {
  Check,
  Download,
  ImagePlus,
  Loader2,
  Maximize,
  Save,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  getFriendlyErrorMessage,
  extractFriendlyError,
} from "@/utils/friendly-errors";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { V2ImageLibraryDialog } from "@/components/v2/creator/V2ImageLibraryDialog";
import { v2NotifyFailure } from "@/components/v2/creator/v2-notify-failure";
import { V2BeforeAfterSlider } from "@/components/v2/creator/V2BeforeAfterSlider";

/**
 * v2 Creator — Upscale tab. Ported 1:1 from the upscale logic in
 * src/pages/Creator.tsx (upload / pick image, upscale factor 1-4, temp upload
 * to the `user-uploads` bucket at `{userId}/upscale-temp/...`, `upscale-image`
 * edge function with `{ imageUrl, upscaleFactor }`, data-URL persistence to the
 * `upscaled` folder, auto-save to library, download). Zero business-logic
 * changes; UI is v2 (shadcn primitives + v2 tokens only).
 *
 * UI enhancement (per ticket): a polished pointer-driven before/after
 * comparison slider replaces v1's inert resolution-comparison block (whose
 * setUpscaledDimensions was never called, so it never rendered).
 */

type Dimensions = { width: number; height: number };

const getImageDimensions = (url: string): Promise<Dimensions> =>
  new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = reject;
    img.src = url;
  });

export function V2UpscaleTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [loading, setLoading] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [upscaleFactor, setUpscaleFactor] = useState<number>(2);
  const [output, setOutput] = useState<string | null>(null);
  const [outputSaved, setOutputSaved] = useState(false);
  // Factor captured at successful generation time. Manual "Save to Library"
  // uses THIS (not the live slider) so post-generation slider changes don't
  // corrupt the saved model_used metadata.
  const [generatedFactor, setGeneratedFactor] = useState<number>(2);
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  const [originalDimensions, setOriginalDimensions] =
    useState<Dimensions | null>(null);
  const [upscaledDimensions, setUpscaledDimensions] =
    useState<Dimensions | null>(null);

  // Cancellation guard: set true on unmount so the async upscale flow stops
  // mutating state after the component is gone.
  const cancelledRef = useRef(false);
  // Track object URLs created for previews so we can revoke them on cleanup.
  const objectUrlsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current.clear();
    };
  }, []);

  const revokePreview = () => {
    if (uploadPreview && objectUrlsRef.current.has(uploadPreview)) {
      URL.revokeObjectURL(uploadPreview);
      objectUrlsRef.current.delete(uploadPreview);
    }
  };

  const resetOutput = () => {
    setOutput(null);
    setOutputSaved(false);
    setOriginalDimensions(null);
    setUpscaledDimensions(null);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    revokePreview();
    resetOutput();

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result as string;
      setUploadedImage(result);
    };
    reader.readAsDataURL(file);

    const preview = URL.createObjectURL(file);
    objectUrlsRef.current.add(preview);
    setUploadPreview(preview);

    e.target.value = "";
  };

  const handleLibraryImageSelect = (imageUrl: string) => {
    revokePreview();
    resetOutput();
    setUploadedImage(imageUrl);
    setUploadPreview(imageUrl);
  };

  const handleRemoveImage = () => {
    revokePreview();
    resetOutput();
    setUploadedImage(null);
    setUploadPreview(null);
  };

  const persistDataUrlImage = async (
    dataUrl: string,
    folder = "upscaled",
  ): Promise<string> => {
    if (!user?.id) return dataUrl;

    const response = await fetch(dataUrl);
    const blob = await response.blob();
    const extension =
      blob.type.includes("jpeg") || blob.type.includes("jpg") ? "jpg" : "png";
    const fileName = `${user.id}/${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabase.storage
      .from("user-images")
      .upload(fileName, blob, {
        contentType: blob.type || "image/png",
        cacheControl: "3600",
      });

    if (error) {
      console.error("Upscaled image storage upload error:", error);
      throw new Error(
        "The image was upscaled but could not be saved. Please try again.",
      );
    }

    const { data } = supabase.storage
      .from("user-images")
      .getPublicUrl(fileName);
    return data.publicUrl;
  };

  const saveOutputToLibrary = async (
    url: string,
    title: string,
    promptUsed: string | null,
    modelUsed: string | null,
  ) => {
    if (!user?.id) return;
    try {
      let finalUrl = url;

      if (url.startsWith("data:")) {
        try {
          const [meta, base64Data] = url.split(",");
          const mimeMatch = meta.match(/^data:(.*?);/);
          const mimeType = mimeMatch?.[1] || "image/png";
          const extension =
            mimeType.split("/")[1] === "jpeg"
              ? "jpg"
              : mimeType.split("/")[1] || "png";

          const binaryString = atob(base64Data);
          const bytes = new Uint8Array(binaryString.length);
          for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mimeType });

          const fileName = `${user.id}/${crypto.randomUUID()}.${extension}`;
          const { error: uploadError } = await supabase.storage
            .from("user-images")
            .upload(fileName, blob, {
              contentType: mimeType,
              cacheControl: "3600",
            });

          if (!uploadError) {
            const { data: publicUrlData } = supabase.storage
              .from("user-images")
              .getPublicUrl(fileName);
            finalUrl = publicUrlData.publicUrl;
          } else {
            console.error(
              "Storage upload error during auto-save:",
              uploadError,
            );
          }
        } catch (uploadErr) {
          console.error("Base64 conversion failed during auto-save:", uploadErr);
        }
      }

      const { error } = await supabase.from("user_images").insert({
        user_id: user.id,
        title,
        image_url: finalUrl,
        prompt_used: promptUsed,
        model_used: modelUsed,
      });

      if (error) {
        console.error("Auto-save to library failed:", error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      if (!cancelledRef.current) setOutputSaved(true);
    } catch (err) {
      console.error("Auto-save error:", err);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!output || !user?.id || outputSaved) return;
    await saveOutputToLibrary(
      output,
      "Upscaled Image",
      null,
      `Upscaled ${generatedFactor}x`,
    );
    v2Toast.success({
      title: "Saved to library!",
    });
  };

  const handleUpscale = async () => {
    if (!uploadedImage) {
      v2Toast.error({ title: "Please upload an image to upscale" });
      return;
    }

    setLoading(true);
    resetOutput();

    try {
      // Capture original image dimensions for the before/after comparison.
      try {
        const origDims = await getImageDimensions(uploadedImage);
        if (!cancelledRef.current) setOriginalDimensions(origDims);
      } catch {
        console.log("Could not get original dimensions");
      }

      // Upload base64 image to storage first to avoid request size limits.
      let imageUrlToUpscale = uploadedImage;

      if (uploadedImage.startsWith("data:")) {
        v2Toast({ title: "Preparing image for upscaling..." });
        try {
          const response = await fetch(uploadedImage);
          const blob = await response.blob();

          const fileName = `${user?.id}/upscale-temp/${Date.now()}-${Math.random()
            .toString(36)
            .substring(7)}.jpg`;

          const { error: uploadError } = await supabase.storage
            .from("user-uploads")
            .upload(fileName, blob, {
              contentType: blob.type || "image/jpeg",
              upsert: true,
            });

          if (uploadError) {
            console.error("Storage upload error:", uploadError);
            throw new Error("Failed to prepare image. Please try again.");
          }

          const {
            data: { publicUrl },
          } = supabase.storage.from("user-uploads").getPublicUrl(fileName);

          imageUrlToUpscale = publicUrl;
          console.log("Image uploaded for upscaling:", publicUrl);
        } catch (uploadErr: any) {
          console.error("Error uploading image:", uploadErr);
          throw new Error(
            uploadErr.message || "Failed to prepare image for upscaling.",
          );
        }
      }

      const { data, error } = await supabase.functions.invoke("upscale-image", {
        body: {
          imageUrl: imageUrlToUpscale,
          upscaleFactor: upscaleFactor,
        },
      });

      if (error) {
        console.error("Upscale function error:", error);
        const upscaleMsg = await extractFriendlyError(error, "Image upscaling");
        throw new Error(upscaleMsg);
      }

      if (!data?.imageUrl) {
        console.error("Upscale response missing imageUrl:", data);
        throw new Error("No upscaled image returned");
      }

      let upscaledImageUrl = data.imageUrl;
      if (upscaledImageUrl.startsWith("data:")) {
        upscaledImageUrl = await persistDataUrlImage(upscaledImageUrl, "upscaled");
      }

      // Capture upscaled dimensions for the before/after comparison summary.
      try {
        const upDims = await getImageDimensions(upscaledImageUrl);
        if (!cancelledRef.current) setUpscaledDimensions(upDims);
      } catch {
        console.log("Could not get upscaled dimensions");
      }

      // Persist to library regardless of mount state (side-effect should
      // complete), but skip UI mutations if the component unmounted.
      if (cancelledRef.current) {
        saveOutputToLibrary(
          upscaledImageUrl,
          "Upscaled Image",
          null,
          `Upscaled ${upscaleFactor}x`,
        );
        return;
      }

      setOutput(upscaledImageUrl);
      setGeneratedFactor(upscaleFactor);
      v2Toast.success({ title: "Image upscaled successfully!" });

      // Auto-save to library.
      saveOutputToLibrary(
        upscaledImageUrl,
        "Upscaled Image",
        null,
        `Upscaled ${upscaleFactor}x`,
      );
    } catch (error: any) {
      console.error("Upscale error:", error);
      const errorMsg = getFriendlyErrorMessage(error.message, "Upscaling");
      v2NotifyFailure({
        userId: user?.id,
        title: "Upscaling failed",
        reason: errorMsg,
        type: "generation_failed",
        toastDurationMs: 6000,
      });
    } finally {
      if (!cancelledRef.current) {
        setLoading(false);
      }
    }
  };

  const handleDownload = async () => {
    if (!output) return;
    try {
      const response = await fetch(output);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "upscaled-image.jpg";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Download failed:", error);
      v2Toast.error({
        title: "Failed to download image",
        description: "Try right-clicking and 'Save Image As'",
      });
    }
  };

  const megapixels = (d: Dimensions) =>
    ((d.width * d.height) / 1_000_000).toFixed(1);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Input / settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Image Upscaling</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Upload / pick image */}
          <div className="space-y-2">
            <Label>Upload Image (Required)</Label>

            {uploadPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-border">
                <img
                  src={uploadPreview}
                  alt="Uploaded"
                  className="w-full object-contain"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={handleRemoveImage}
                  disabled={loading}
                  className="absolute right-2 top-2 gap-1"
                >
                  <X className="h-4 w-4" />
                  Remove
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <label
                  className={cn(
                    "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 py-10 transition-colors hover:border-primary/40 hover:bg-primary/5",
                    loading && "pointer-events-none opacity-60",
                  )}
                >
                  <ImagePlus className="h-8 w-8 text-muted-foreground" />
                  <span className="text-sm font-medium text-muted-foreground">
                    Click to upload an image
                  </span>
                  <span className="text-xs text-muted-foreground/70">
                    JPG, PNG, or WEBP
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleImageUpload}
                    disabled={loading}
                  />
                </label>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => setLibraryDialogOpen(true)}
                  disabled={loading}
                >
                  Choose from My Images
                </Button>
              </div>
            )}
          </div>

          {/* Upscale factor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Upscale Factor</Label>
              <span className="font-mono text-sm font-semibold text-primary">
                {upscaleFactor}x
              </span>
            </div>
            <Slider
              min={1}
              max={4}
              step={1}
              value={[upscaleFactor]}
              onValueChange={(v) => setUpscaleFactor(v[0])}
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground">
              Increases image dimensions by {upscaleFactor}x
            </p>
          </div>

          <Button
            onClick={handleUpscale}
            disabled={loading || !uploadedImage}
            className="w-full py-6 text-base font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Upscaling...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                Upscale Image
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Output */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Output</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-[320px] items-center justify-center">
              <div className="space-y-4 text-center">
                <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">
                  Enhancing your image...
                </p>
              </div>
            </div>
          ) : output ? (
            <div className="space-y-4">
              {/* Before/after comparison slider (UI enhancement) */}
              {uploadPreview ? (
                <V2BeforeAfterSlider
                  beforeSrc={uploadPreview}
                  afterSrc={output}
                  beforeLabel="Original"
                  afterLabel={`Upscaled ${generatedFactor}x`}
                />
              ) : (
                <img
                  src={output}
                  alt="Upscaled"
                  className="w-full rounded-xl border border-border"
                />
              )}

              {/* Resolution comparison summary */}
              {originalDimensions && upscaledDimensions && (
                <div className="space-y-3 rounded-lg bg-muted/50 p-4">
                  <h3 className="text-sm font-medium text-muted-foreground">
                    Resolution Comparison
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <p className="mb-1 text-xs text-muted-foreground">
                        Original
                      </p>
                      <p className="font-mono text-sm font-semibold">
                        {originalDimensions.width} × {originalDimensions.height}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {megapixels(originalDimensions)} MP
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="mb-1 text-xs text-muted-foreground">
                        Upscaled ({generatedFactor}x)
                      </p>
                      <p className="font-mono text-sm font-semibold text-primary">
                        {upscaledDimensions.width} × {upscaledDimensions.height}
                      </p>
                      <p className="text-xs text-primary">
                        {megapixels(upscaledDimensions)} MP
                      </p>
                    </div>
                  </div>
                  <p className="text-center text-xs text-muted-foreground">
                    <Sparkles className="inline-block h-3.5 w-3.5 align-text-bottom" />{" "}
                    {(
                      (upscaledDimensions.width * upscaledDimensions.height) /
                      (originalDimensions.width * originalDimensions.height)
                    ).toFixed(1)}
                    x more pixels • Download to see full quality
                  </p>
                </div>
              )}

              <div className="flex gap-2">
                <Button
                  onClick={handleSaveToLibrary}
                  variant="default"
                  className="flex-1 gap-2"
                  disabled={outputSaved}
                >
                  {outputSaved ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {outputSaved ? "Saved" : "Save to Library"}
                </Button>
                <Button
                  onClick={handleDownload}
                  variant="outline"
                  className="flex-1"
                >
                  <Download className="mr-2 h-4 w-4" />
                  Download Image
                </Button>
              </div>
            </div>
          ) : (
            <V2EmptyState
              icon={Maximize}
              title="No upscaled image yet"
              description="Upload an image and choose an upscale factor to enhance its resolution."
            />
          )}
        </CardContent>
      </Card>

      <V2ImageLibraryDialog
        open={libraryDialogOpen}
        onOpenChange={setLibraryDialogOpen}
        onSelectImage={handleLibraryImageSelect}
        title="Select an image to upscale"
        description="Choose an image from your library"
      />
    </div>
  );
}
