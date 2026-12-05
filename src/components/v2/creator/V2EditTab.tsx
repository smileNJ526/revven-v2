import { useEffect, useRef, useState } from "react";
import {
  Check,
  Dna,
  Download,
  Gem,
  ImagePlus,
  Lightbulb,
  Loader2,
  Palette,
  Replace,
  Save,
  Scissors,
  Sparkles,
  Type,
  Wand2,
  Waves,
  Wind,
  X,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import {
  getFriendlyErrorMessage,
  extractFriendlyError,
} from "@/utils/friendly-errors";
import { VoiceInput } from "@/components/VoiceInput";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { V2ImageLibraryDialog } from "@/components/v2/creator/V2ImageLibraryDialog";
import { v2NotifyFailure } from "@/components/v2/creator/v2-notify-failure";

/**
 * v2 Creator — Edit tab. Ported 1:1 from the edit logic in
 * src/pages/Creator.tsx (`activeTab === "edit"` branch):
 *   - A single REQUIRED source image (upload or pick from library).
 *   - An edit model selector (same 11 models as v1).
 *   - A prompt (hidden/omitted for `backgroundRemove` which needs no text).
 *   - Calls the `edit-image` edge function with the IDENTICAL payload:
 *       { model, imageUrl, outputFormat: "png", enableSafetyChecker: true }
 *     plus `prompt` for every model EXCEPT `backgroundRemove`.
 *   - Data-URL results are persisted to the `edited` folder in the
 *     `user-images` bucket, then auto-saved to the library.
 * Zero business-logic changes; UI is v2 (shadcn primitives + v2 tokens only).
 *
 * Note (parity): v1's edit branch uses plain `extractFriendlyError` with NO
 * content-policy modal (unlike the image tab), so this tab intentionally has
 * no content-policy handling either.
 */

type EditModel =
  | "reve"
  | "seedream"
  | "kontext"
  | "kontextMax"
  | "nanoBanana"
  | "backgroundRemove"
  | "backgroundReplace"
  | "flux2Flex"
  | "wanEdit"
  | "wanProEdit"
  | "gptImage2";

const editModelDisplayName = (m: EditModel): string =>
  m === "reve"
    ? "Reve"
    : m === "seedream"
      ? "Seedream"
      : m === "kontext"
        ? "FLUX.1 Kontext [pro]"
        : m === "kontextMax"
          ? "FLUX.1 Kontext [max]"
          : m === "flux2Flex"
            ? "Flux 2 Flex"
            : m === "gptImage2"
              ? "GPT Image 2"
              : m === "backgroundRemove"
                ? "Bria RMBG 2.0"
                : m === "backgroundReplace"
                  ? "Bria Background Replace"
                  : m === "wanEdit"
                    ? "WAN 2.7 Edit"
                    : m === "wanProEdit"
                      ? "WAN 2.7 Pro Edit"
                      : "Nano Banana";

const editModelHint = (m: EditModel): string =>
  m === "backgroundRemove"
    ? "Tool: Bria RMBG 2.0 - Just upload, no description needed"
    : m === "backgroundReplace"
      ? "Tool: Bria Background Replace - Describe the new background you want"
      : m === "reve"
        ? "Tool: Reve - Perfect for quick touch-ups"
        : m === "seedream"
          ? "Tool: Seedream 5.0 Pro - Great for major creative changes"
          : m === "kontext"
            ? "Tool: FLUX.1 Kontext [pro] - Professional quality editing"
            : m === "kontextMax"
              ? "Tool: FLUX.1 Kontext [max] - The highest quality option"
              : m === "flux2Flex"
                ? "Tool: Flux 2 Flex - Great for text in images & fine-tuned control"
                : m === "gptImage2"
                  ? "Tool: GPT Image 2 - OpenAI's next-generation alpha editor with flexible resolution"
                  : m === "wanEdit"
                    ? "Tool: WAN 2.7 Edit - Fast cinematic image editing"
                    : m === "wanProEdit"
                      ? "Tool: WAN 2.7 Pro Edit - Premium cinematic quality editing"
                      : "Tool: Nano Banana (Gemini) - Fast and efficient";

export function V2EditTab() {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const { user, session } = useAuth();
  const queryClient = useQueryClient();

  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [outputSaved, setOutputSaved] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [editModel, setEditModel] = useState<EditModel>("reve");
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  // Model + prompt captured at successful generation time so manual
  // "Save to Library" uses THESE (not live state) and post-generation control
  // changes don't corrupt saved metadata.
  const [generatedModelName, setGeneratedModelName] = useState<string | null>(
    null,
  );
  const [generatedPrompt, setGeneratedPrompt] = useState<string | null>(null);

  // Cancellation guard: set true on unmount so the async edit flow stops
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
    folder = "edited",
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
      console.error("Edited image storage upload error:", error);
      throw new Error(
        "The image was edited but could not be saved. Please try again.",
      );
    }

    const { data } = supabase.storage
      .from("user-images")
      .getPublicUrl(fileName);
    return data.publicUrl;
  };

  const getCreatorFunctionAuthHeaders = async () => {
    const {
      data: { session: currentSession },
      error: sessionError,
    } = await supabase.auth.getSession();
    if (sessionError) {
      console.error(
        "Unable to read auth session before image editing:",
        sessionError,
      );
    }

    let activeSession = currentSession ?? session;
    const expiresSoon = activeSession?.expires_at
      ? activeSession.expires_at * 1000 - Date.now() < 60_000
      : false;

    if (expiresSoon) {
      const {
        data: { session: refreshedSession },
        error: refreshError,
      } = await supabase.auth.refreshSession();
      if (refreshError) {
        console.error(
          "Unable to refresh auth session before image editing:",
          refreshError,
        );
      }
      activeSession = refreshedSession ?? activeSession;
    }

    if (!activeSession?.access_token) {
      throw new Error(
        "Your session expired. Please log in again and retry image editing.",
      );
    }

    return { Authorization: `Bearer ${activeSession.access_token}` };
  };

  // Returns true only when the row was actually persisted to `user_images`.
  // A data-URL storage-upload failure is non-fatal (we fall back to inserting
  // the data URL), matching v1; a DB insert failure returns false so callers
  // can surface an error instead of a false success.
  const saveOutputToLibrary = async (
    url: string,
    title: string,
    promptUsed: string | null,
    modelUsed: string | null,
  ): Promise<boolean> => {
    if (!user?.id) return false;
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
        return false;
      }

      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      if (!cancelledRef.current) setOutputSaved(true);
      return true;
    } catch (err) {
      console.error("Auto-save error:", err);
      return false;
    }
  };

  const handleSaveToLibrary = async () => {
    if (!output || !user?.id || outputSaved) return;
    const saved = await saveOutputToLibrary(
      output,
      "Edited Image",
      generatedPrompt,
      generatedModelName,
    );
    if (saved) {
      v2Toast.success({
        title: "Saved to library with prompt and model info!",
      });
    } else {
      v2Toast.error({
        title: "Failed to save to library",
        description: "Please try again.",
      });
    }
  };

  const handleEdit = async () => {
    // v1 validation: prompt required unless backgroundRemove; image required.
    if (!prompt.trim() && editModel !== "backgroundRemove") {
      v2Toast.error({ title: "Please enter a prompt" });
      return;
    }
    if (!uploadedImage) {
      v2Toast.error({ title: "Please upload an image to edit" });
      return;
    }

    setLoading(true);
    resetOutput();

    try {
      const requestBody: any = {
        model: editModel,
        imageUrl: uploadedImage,
        outputFormat: "png",
        enableSafetyChecker: true,
      };

      // Only include prompt for models that need it (mirrors v1).
      if (editModel !== "backgroundRemove") {
        requestBody.prompt = prompt;
      }

      const { data, error } = await supabase.functions.invoke("edit-image", {
        body: requestBody,
        headers: await getCreatorFunctionAuthHeaders(),
      });

      if (error) {
        console.error("Edit error:", error);
        const friendlyMsg = await extractFriendlyError(error, "Image editing");
        throw new Error(friendlyMsg);
      }

      if (!data || !data.imageUrl) {
        throw new Error("No edited image URL in response");
      }

      let editedImageUrl = data.imageUrl;
      if (editedImageUrl.startsWith("data:")) {
        editedImageUrl = await persistDataUrlImage(editedImageUrl, "edited");
      }

      const modelName = editModelDisplayName(editModel);
      const promptUsed = editModel === "backgroundRemove" ? null : prompt;
      const action =
        editModel === "backgroundRemove"
          ? "background removed"
          : editModel === "backgroundReplace"
            ? "background replaced"
            : "edited";

      // Persist to library regardless of mount state (side-effect should
      // complete), but skip UI mutations if the component unmounted.
      if (cancelledRef.current) {
        saveOutputToLibrary(
          editedImageUrl,
          "Edited Image",
          promptUsed,
          modelName,
        );
        return;
      }

      setOutput(editedImageUrl);
      setGeneratedModelName(modelName);
      setGeneratedPrompt(promptUsed);
      v2Toast.success({
        title: `Image ${action} successfully with ${modelName}!`,
      });

      // Auto-save to library.
      saveOutputToLibrary(editedImageUrl, "Edited Image", promptUsed, modelName);
    } catch (error: any) {
      console.error("Edit error:", error);
      const errorMsg = getFriendlyErrorMessage(error.message, "Generation");
      v2NotifyFailure({
        userId: user?.id,
        title: "Generation failed",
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
      link.download = "edited-image.png";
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

  const needsPrompt = editModel !== "backgroundRemove";
  const editDisabled =
    loading || !uploadedImage || (needsPrompt && !prompt.trim());

  const editButtonLabel =
    editModel === "backgroundRemove"
      ? "Remove Background"
      : editModel === "backgroundReplace"
        ? "Replace Background"
        : `Edit with ${editModelDisplayName(editModel)}`;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Input / settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Image Editing</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Upload / pick source image (required) */}
          <div className="space-y-2">
            <Label>Upload Image (Required)</Label>

            {uploadPreview ? (
              <div className="relative overflow-hidden rounded-xl border border-border">
                <img
                  src={uploadPreview}
                  alt="Image to edit"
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

          {/* Edit model selector */}
          <div className="space-y-2">
            <Label>Edit Model</Label>
            <Select
              value={editModel}
              onValueChange={(v) => setEditModel(v as EditModel)}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a model" />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
                <SelectItem value="reve">
                  <span className="flex items-center gap-2">
                    <Zap className="h-4 w-4 shrink-0" />
                    Reve
                  </span>
                </SelectItem>
                <SelectItem value="seedream">
                  <span className="flex items-center gap-2">
                    <Palette className="h-4 w-4 shrink-0" />
                    Seedream 5.0 Pro
                  </span>
                </SelectItem>
                <SelectItem value="kontext">
                  <span className="flex items-center gap-2">
                    <Gem className="h-4 w-4 shrink-0" />
                    FLUX.1 Kontext [pro]
                  </span>
                </SelectItem>
                <SelectItem value="kontextMax">
                  <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 shrink-0" />
                    FLUX.1 Kontext [max]
                  </span>
                </SelectItem>
                <SelectItem value="flux2Flex">
                  <span className="flex items-center gap-2">
                    <Type className="h-4 w-4 shrink-0" />
                    Flux 2 Flex
                  </span>
                </SelectItem>
                <SelectItem value="gptImage2">
                  <span className="flex items-center gap-2">
                    <Dna className="h-4 w-4 shrink-0" />
                    GPT Image 2 Edit
                  </span>
                </SelectItem>
                <SelectItem value="wanEdit">
                  <span className="flex items-center gap-2">
                    <Waves className="h-4 w-4 shrink-0" />
                    WAN 2.7 Edit
                  </span>
                </SelectItem>
                <SelectItem value="wanProEdit">
                  <span className="flex items-center gap-2">
                    <Wind className="h-4 w-4 shrink-0" />
                    WAN 2.7 Pro Edit
                  </span>
                </SelectItem>
                <SelectItem value="nanoBanana">
                  <span className="flex items-center gap-2">
                    <Wand2 className="h-4 w-4 shrink-0" />
                    Nano Banana
                  </span>
                </SelectItem>
                <SelectItem value="backgroundRemove">
                  <span className="flex items-center gap-2">
                    <Scissors className="h-4 w-4 shrink-0" />
                    Bria RMBG 2.0
                  </span>
                </SelectItem>
                <SelectItem value="backgroundReplace">
                  <span className="flex items-center gap-2">
                    <Replace className="h-4 w-4 shrink-0" />
                    Bria Background Replace
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{editModelHint(editModel)}</span>
            </p>
          </div>

          {/* Prompt (hidden for backgroundRemove) */}
          {needsPrompt && (
            <div className="space-y-2">
              <Label>Edit Instructions</Label>
              <div className="relative">
                <Textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder={
                    editModel === "backgroundReplace"
                      ? "Describe the new background (e.g., 'A sunny beach with palm trees', 'Modern city skyline at night', 'Snowy mountain landscape')"
                      : "Describe how to edit the image (e.g., 'Add a sunset in the background', 'Change the color to blue', 'Give him a friend')"
                  }
                  className="min-h-[180px] resize-none pr-14 text-base"
                />
                <div className="absolute bottom-3 right-3">
                  <VoiceInput
                    onTranscription={(text) => {
                      setPrompt((prev) => (prev ? `${prev} ${text}` : text));
                    }}
                  />
                </div>
              </div>
              <div className="text-xs text-muted-foreground">
                {prompt.length} characters
              </div>
            </div>
          )}

          <Button
            onClick={handleEdit}
            disabled={editDisabled}
            className="w-full gap-2 py-6 text-base font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Editing...
              </>
            ) : (
              <>
                <Wand2 className="h-5 w-5" />
                {editButtonLabel}
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Output */}
      <Card className="min-h-[500px]">
        <CardHeader>
          <CardTitle className="text-lg">Output</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex h-[300px] items-center justify-center">
              <div className="space-y-4 text-center">
                <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
                <p className="text-muted-foreground">Editing your image...</p>
              </div>
            </div>
          ) : output ? (
            <div className="space-y-4">
              <img
                src={output}
                alt="Edited"
                className="w-full rounded-lg border border-border"
              />
              <div className="flex gap-2">
                <Button
                  onClick={handleSaveToLibrary}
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
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>
              </div>
            </div>
          ) : (
            <V2EmptyState
              icon={Sparkles}
              title="No edited image yet"
              description="Upload an image, pick an edit model, and describe your changes."
            />
          )}
        </CardContent>
      </Card>

      <V2ImageLibraryDialog
        open={libraryDialogOpen}
        onOpenChange={setLibraryDialogOpen}
        onSelectImage={handleLibraryImageSelect}
        title="Select an image to edit"
        description="Choose an image from your library"
      />
    </div>
  );
}
