import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import {
  AlertTriangle,
  Atom,
  Bot,
  Brain,
  Check,
  Crown,
  Dna,
  Download,
  Gem,
  ImagePlus,
  Lightbulb,
  Loader2,
  Rocket,
  Ruler,
  Save,
  Sparkles,
  Sprout,
  Target,
  Type,
  Waves,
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useClone } from "@/contexts/CloneContext";
import { useQueryClient } from "@tanstack/react-query";
import { getFriendlyErrorMessage, extractFriendlyError } from "@/utils/friendly-errors";
import { isContentPolicyError } from "@/utils/contentPolicyError";
import { VoiceInput } from "@/components/VoiceInput";
import { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2EmptyState } from "@/components/v2/states/V2States";
import { V2ImageLibraryDialog } from "@/components/v2/creator/V2ImageLibraryDialog";
import { v2NotifyFailure } from "@/components/v2/creator/v2-notify-failure";

/**
 * v2 Creator — Image tab. Ported 1:1 from the image logic in
 * src/pages/Creator.tsx (models, aspect ratios, upload flow, edge function
 * calls, polling, save/download). Zero business-logic changes; UI is v2.
 */

type ImageModel =
  | "nanoBanana"
  | "nanoBananaPro"
  | "nanoBanana2"
  | "fluxKontextMax"
  | "flux2Flex"
  | "gptImage15"
  | "gptImage2"
  | "wanT2I"
  | "wanEdit"
  | "wanProEdit"
  | "seedreamT2I"
  | "grokImagine";

type AspectRatio =
  | "1:1"
  | "16:9"
  | "9:16"
  | "4:3"
  | "3:4"
  | "21:9"
  | "9:21";

// Native aspect ratio support per model (no fallbacks) — mirrors v1.
const modelSupportedRatios: Record<string, AspectRatio[]> = {
  nanoBanana: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  nanoBananaPro: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  nanoBanana2: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  fluxKontextMax: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  flux2Flex: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  gptImage15: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  gptImage2: ["1:1", "16:9", "9:16", "4:3", "3:4", "21:9", "9:21"],
  wanT2I: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  wanEdit: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  wanProEdit: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  seedreamT2I: ["1:1", "16:9", "9:16", "4:3", "3:4"],
  grokImagine: ["1:1", "16:9", "9:16", "4:3", "3:4"],
};

const imageCompatibleModels = [
  "nanoBanana",
  "nanoBananaPro",
  "nanoBanana2",
  "gptImage15",
  "gptImage2",
  "seedreamT2I",
  "wanEdit",
  "wanProEdit",
  "grokImagine",
];

const ratioLabel = (r: AspectRatio) =>
  r === "1:1"
    ? "Square (1:1)"
    : r === "16:9"
      ? "Landscape (16:9)"
      : r === "9:16"
        ? "Portrait (9:16)"
        : r === "4:3"
          ? "Landscape (4:3)"
          : r === "3:4"
            ? "Portrait (3:4)"
            : r === "21:9"
              ? "Ultra-wide (21:9)"
              : "Ultra-tall (9:21)";

const modelDisplayName = (m: ImageModel): string =>
  m === "fluxKontextMax"
    ? "FLUX.1 Kontext [max]"
    : m === "nanoBananaPro"
      ? "Nano Banana Pro"
      : m === "nanoBanana2"
        ? "Nano Banana 2"
        : m === "flux2Flex"
          ? "Flux 2 Flex"
          : m === "gptImage15"
            ? "GPT Image 1.5"
            : m === "gptImage2"
              ? "GPT Image 2"
              : m === "wanT2I"
                ? "WAN 2.7"
                : m === "wanEdit"
                  ? "WAN 2.7 Edit"
                  : m === "wanProEdit"
                    ? "WAN 2.7 Pro Edit"
                    : m === "seedreamT2I"
                      ? "Seedream 5.0 Pro"
                      : m === "grokImagine"
                        ? "Grok Imagine"
                        : "Nano Banana";

interface V2ImageTabProps {
  /**
   * Seed prompt/image from navigation (e.g. Prompter -> Creator). Mirrors v1
   * Creator reading location.state.prompt / location.state.imageUrl. Applied
   * once on mount; the parent clears the nav state afterwards so a later
   * remount doesn't re-seed. `seedPrompt` wins over the persisted
   * sessionStorage prompt, matching v1's order (state auto-fill runs after the
   * sessionStorage initializer).
   */
  seedPrompt?: string | null;
  seedImageUrl?: string | null;
}

export function V2ImageTab({ seedPrompt, seedImageUrl }: V2ImageTabProps = {}) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const { user, session } = useAuth();
  const queryClient = useQueryClient();
  const { activeClone, clearActiveClone } = useClone();

  const selectedLoraUrl = activeClone?.loraUrl;
  const loraTriggerPhrase = activeClone?.triggerPhrase;

  const [prompt, setPrompt] = useState(
    () => seedPrompt || sessionStorage.getItem("creator-prompt") || "",
  );
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState<string | null>(null);
  const [outputSaved, setOutputSaved] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(
    () => seedImageUrl || null,
  );
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [imageModel, setImageModel] = useState<ImageModel>("nanoBanana");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(() => {
    const saved = sessionStorage.getItem("creator-aspect-ratio");
    return (saved as AspectRatio) || "1:1";
  });
  const [libraryDialogOpen, setLibraryDialogOpen] = useState(false);
  const [libraryDialogTarget, setLibraryDialogTarget] = useState<
    "upload" | "multi"
  >("upload");
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);

  // Cancellation guard: set true on unmount so the generation + polling loop
  // stops mutating state after the component is gone.
  const cancelledRef = useRef(false);
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Persist prompt + aspect ratio like v1 (sessionStorage keys unchanged).
  useEffect(() => {
    sessionStorage.setItem("creator-prompt", prompt);
  }, [prompt]);
  useEffect(() => {
    sessionStorage.setItem("creator-aspect-ratio", aspectRatio);
  }, [aspectRatio]);

  // Auto-switch to nanoBanana when an incompatible model has uploaded images.
  useEffect(() => {
    if (
      (uploadedImage || uploadedImages.length > 0) &&
      !imageCompatibleModels.includes(imageModel)
    ) {
      setImageModel("nanoBanana");
      v2Toast({
        title:
          "Switched to Nano Banana because the selected model doesn't support uploaded images",
      });
    }
  }, [uploadedImage, uploadedImages, imageModel]);

  // Auto-detect aspect ratio from an image data URL.
  const detectAspectRatio = (dataUrl: string) => {
    const img = new Image();
    img.onload = () => {
      const w = img.width;
      const h = img.height;
      const ratio = w / h;
      const ratios: { value: AspectRatio; r: number }[] = [
        { value: "1:1", r: 1 },
        { value: "16:9", r: 16 / 9 },
        { value: "9:16", r: 9 / 16 },
        { value: "4:3", r: 4 / 3 },
        { value: "3:4", r: 3 / 4 },
        { value: "21:9", r: 21 / 9 },
        { value: "9:21", r: 9 / 21 },
      ];
      let closest = ratios[0];
      let minDiff = Math.abs(ratio - closest.r);
      for (const entry of ratios) {
        const diff = Math.abs(ratio - entry.r);
        if (diff < minDiff) {
          minDiff = diff;
          closest = entry;
        }
      }
      setAspectRatio(closest.value);
    };
    img.src = dataUrl;
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target?: "multi",
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (target === "multi") {
      const filesToProcess = Array.from(files);
      const remainingSlots = 5 - uploadedImages.length;

      if (filesToProcess.length > remainingSlots) {
        v2Toast({
          title: `Only adding ${remainingSlots} images (maximum 5 total)`,
        });
      }

      const isFirst = uploadedImages.length === 0;
      filesToProcess.slice(0, remainingSlots).forEach((file, idx) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result as string;
          setUploadedImages((prev) => {
            if (prev.length >= 5) return prev;
            return [...prev, result];
          });
          if (isFirst && idx === 0) {
            detectAspectRatio(result);
          }
        };
        reader.readAsDataURL(file);
      });
    } else {
      const file = files[0];
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        setUploadedImage(result);
        detectAspectRatio(result);
      };
      reader.readAsDataURL(file);
    }

    e.target.value = "";
  };

  const handleRemoveMultiImage = (index: number) => {
    setUploadedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleLibraryImageSelect = (imageUrl: string) => {
    if (libraryDialogTarget === "multi") {
      setUploadedImages((prev) => {
        if (prev.length >= 5) {
          v2Toast.error({ title: "Maximum 5 images allowed for combining" });
          return prev;
        }
        return [...prev, imageUrl];
      });
    } else {
      setUploadedImage(imageUrl);
    }
  };

  const handleLibraryMultiImageSelect = (imageUrls: string[]) => {
    const currentCount = uploadedImages.length;
    const remainingSlots = 5 - currentCount;
    const imagesToAdd = imageUrls.slice(0, remainingSlots);

    if (imageUrls.length > remainingSlots) {
      v2Toast({ title: `Only added ${remainingSlots} images (maximum 5 total)` });
    }

    setUploadedImages((prev) => [...prev, ...imagesToAdd]);
  };

  // Upload base64 image to storage and get URL (temp video frames path scheme).
  const uploadImageToStorage = async (base64Image: string): Promise<string> => {
    if (!user?.id) {
      console.error("Upload failed: No user ID available");
      throw new Error("Please log in to upload images");
    }

    try {
      const response = await fetch(base64Image);
      const blob = await response.blob();
      const filename = `${user.id}/temp-video-frames/${Date.now()}-${Math.random().toString(36).substring(7)}.jpg`;

      const { data, error } = await supabase.storage
        .from("user-images")
        .upload(filename, blob, {
          contentType: "image/jpeg",
          upsert: false,
        });

      if (error) {
        console.error("Storage upload error:", error);
        throw error;
      }
      console.log("Upload successful:", data);

      const {
        data: { publicUrl },
      } = supabase.storage.from("user-images").getPublicUrl(filename);

      return publicUrl;
    } catch (error: any) {
      console.error("Error uploading image to storage:", error);
      throw new Error(
        error?.message || "Failed to upload image. Please try again.",
      );
    }
  };

  const persistDataUrlImage = async (
    dataUrl: string,
    folder = "generated",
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
      console.error("Generated image storage upload error:", error);
      throw new Error(
        "The image was generated but could not be saved. Please try again.",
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
        "Unable to read auth session before image generation:",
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
          "Unable to refresh auth session before image generation:",
          refreshError,
        );
      }
      activeSession = refreshedSession ?? activeSession;
    }

    if (!activeSession?.access_token) {
      throw new Error(
        "Your session expired. Please log in again and retry image generation.",
      );
    }

    return { Authorization: `Bearer ${activeSession.access_token}` };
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
            console.error("Storage upload error during auto-save:", uploadError);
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
      setOutputSaved(true);
      console.log("Auto-saved to library:", title);
    } catch (err) {
      console.error("Auto-save error:", err);
    }
  };

  const handleSaveToLibrary = async () => {
    if (!output || !user?.id || outputSaved) return;
    await saveOutputToLibrary(output, "Generated Image", prompt, currentModelName);
    v2Toast.success({
      title: "Saved to library with prompt and model info!",
    });
  };

  const [currentModelName, setCurrentModelName] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!prompt.trim()) {
      v2Toast.error({ title: "Please enter a prompt" });
      return;
    }

    setLoading(true);
    setOutput(null);
    setOutputSaved(false);

    try {
      let effectiveModel: ImageModel = imageModel;
      const hasUploadedImages = Boolean(
        uploadedImage || uploadedImages.length > 0,
      );

      if (selectedLoraUrl) {
        effectiveModel = "fluxKontextMax";
      } else if (
        hasUploadedImages &&
        !imageCompatibleModels.includes(imageModel)
      ) {
        effectiveModel = "nanoBanana";
      }

      const usesWanEditInImageTab =
        hasUploadedImages &&
        (effectiveModel === "wanEdit" || effectiveModel === "wanProEdit");

      const requestBody: any = {
        prompt,
        model: effectiveModel,
      };
      requestBody.aspectRatio = aspectRatio;

      if (uploadedImages.length > 0) {
        v2Toast({
          title: `Preparing ${uploadedImages.length} image(s) for generation...`,
        });
        const storageUrls: string[] = [];
        for (const img of uploadedImages) {
          if (img.startsWith("data:")) {
            try {
              const storageUrl = await uploadImageToStorage(img);
              storageUrls.push(storageUrl);
            } catch (uploadErr) {
              console.error("Failed to upload image to storage:", uploadErr);
              throw new Error(
                "Failed to prepare images for generation. Please try again.",
              );
            }
          } else {
            storageUrls.push(img);
          }
        }
        requestBody.imageUrls = storageUrls;
      } else if (uploadedImage) {
        if (uploadedImage.startsWith("data:")) {
          try {
            const storageUrl = await uploadImageToStorage(uploadedImage);
            requestBody.imageUrl = storageUrl;
          } catch (uploadErr) {
            console.error("Failed to upload image to storage:", uploadErr);
            throw new Error(
              "Failed to prepare image for generation. Please try again.",
            );
          }
        } else {
          requestBody.imageUrl = uploadedImage;
        }
      }

      if (selectedLoraUrl && activeClone) {
        requestBody.loraUrl = selectedLoraUrl;
        if (loraTriggerPhrase) {
          requestBody.loraTriggerPhrase = loraTriggerPhrase;
        }
        console.log(
          "Using clone with fluxKontextMax + LoRA:",
          activeClone.name,
        );
      }

      const wanEditBody: any = {
        prompt,
        model: effectiveModel,
        aspectRatio,
        enableSafetyChecker: true,
      };
      if (usesWanEditInImageTab) {
        if (uploadedImages.length > 0) {
          const wanStorageUrls: string[] = [];
          for (const img of uploadedImages) {
            if (img.startsWith("data:")) {
              const url = await uploadImageToStorage(img);
              wanStorageUrls.push(url);
            } else {
              wanStorageUrls.push(img);
            }
          }
          wanEditBody.imageUrls = wanStorageUrls;
        } else if (uploadedImage) {
          wanEditBody.imageUrl = uploadedImage.startsWith("data:")
            ? await uploadImageToStorage(uploadedImage)
            : uploadedImage;
        }
      }

      const invokeResult = usesWanEditInImageTab
        ? await supabase.functions.invoke("edit-image", {
            body: wanEditBody,
            headers: await getCreatorFunctionAuthHeaders(),
          })
        : await supabase.functions.invoke("generate-image", {
            body: requestBody,
            headers: await getCreatorFunctionAuthHeaders(),
          });

      const { data, error } = invokeResult;

      if (!data && !error) {
        throw new Error(
          "Request timed out. Please try a shorter prompt or different model.",
        );
      }

      if (error) {
        console.error("Image generation error:", error);

        let parsedErrorBody: any = null;
        try {
          if (error.context && typeof error.context.json === "function") {
            parsedErrorBody = await error.context.json();
            const policyError = isContentPolicyError(parsedErrorBody);
            if (policyError) {
              if (cancelledRef.current) return;
              setContentPolicyError({
                isOpen: true,
                explanation: policyError.explanation,
              });
              return;
            }
          }
        } catch {
          // Continue to friendly error
        }

        const friendlyMsg =
          parsedErrorBody?.error ||
          parsedErrorBody?.message ||
          (await extractFriendlyError(error, "Image generation"));
        throw new Error(friendlyMsg);
      }

      let imageResult = data;

      if (
        (effectiveModel === "grokImagine" || effectiveModel === "gptImage2") &&
        data?.status === "processing" &&
        data?.requestId
      ) {
        const displayName =
          effectiveModel === "gptImage2" ? "GPT Image 2" : "Grok Imagine";
        v2Toast({
          title: `${displayName} is generating`,
          description:
            "This model runs in the background and can take a bit longer.",
        });

        const maxAttempts = 90;
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
          const pollDelay = attempt < 10 ? 2500 : 4000;
          await new Promise((resolve) => setTimeout(resolve, pollDelay));

          // Abort polling if the component unmounted (tab switch / navigation).
          if (cancelledRef.current) return;

          const { data: statusData, error: statusError } =
            await supabase.functions.invoke("check-image-status", {
              body: {
                requestId: data.requestId,
                model: data.model || effectiveModel,
              },
            });

          if (cancelledRef.current) return;

          if (statusError) {
            const friendlyMsg = await extractFriendlyError(
              statusError,
              "Image generation",
            );
            throw new Error(friendlyMsg);
          }

          if (statusData?.status === "success" && statusData.imageUrl) {
            imageResult = statusData;
            break;
          }

          if (statusData?.status === "failed") {
            throw new Error(
              statusData.error ||
                `${displayName} generation failed. Please try again.`,
            );
          }
        }
      }

      if (!imageResult || !imageResult.imageUrl) {
        throw new Error("No image URL in response");
      }

      let displayImageUrl = imageResult.imageUrl;
      if (displayImageUrl.startsWith("data:")) {
        displayImageUrl = await persistDataUrlImage(displayImageUrl, "generated");
      }

      // Persist to library regardless of mount state (side-effect should
      // complete), but skip UI mutations if the component unmounted.
      if (cancelledRef.current) {
        const imageTitleBg = selectedLoraUrl
          ? `[Clone] Generated Image`
          : "Generated Image";
        saveOutputToLibrary(
          displayImageUrl,
          imageTitleBg,
          prompt,
          modelDisplayName(effectiveModel),
        );
        return;
      }

      setOutput(displayImageUrl);
      const modelName = modelDisplayName(effectiveModel);
      setCurrentModelName(modelName);
      v2Toast.success({
        title: `Image generated successfully with ${modelName}!`,
      });

      const imageTitle = selectedLoraUrl
        ? `[Clone] Generated Image`
        : "Generated Image";
      saveOutputToLibrary(displayImageUrl, imageTitle, prompt, modelName);
    } catch (error: any) {
      console.error("Generation error:", error);
      const errorMsg = getFriendlyErrorMessage(error.message, "Generation");
      // Mirror v1 notifyFailure semantics: error toast + persisted failure
      // notification (DB record) so the user can review it in their bell.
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

  const supportedRatios =
    modelSupportedRatios[imageModel] || modelSupportedRatios.nanoBanana;

  const hasRefImages = uploadedImage || uploadedImages.length > 0;

  const handleDownload = async () => {
    if (!output) return;
    try {
      const response = await fetch(output);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "generated-image.png";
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

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Input / settings */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Image Generation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Model selector (hidden while a Clone is active) */}
          {!selectedLoraUrl && (
            <div className="space-y-2">
              <Label>Image Model</Label>
              <Select
                value={imageModel}
                onValueChange={(v) => {
                  const newModel = v as ImageModel;
                  setImageModel(newModel);
                  const supported =
                    modelSupportedRatios[newModel] ||
                    modelSupportedRatios.nanoBanana;
                  if (!supported.includes(aspectRatio)) {
                    setAspectRatio("1:1");
                  }
                }}
                disabled={loading}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent
                  className={portalClass}
                  style={{ zoom: scale }}
                >
                  <SelectItem value="nanoBanana">
                    <span className="flex items-center gap-2">
                      <Zap className="h-4 w-4 shrink-0" />
                      Nano Banana
                    </span>
                  </SelectItem>
                  <SelectItem value="nanoBananaPro">
                    <span className="flex items-center gap-2">
                      <Rocket className="h-4 w-4 shrink-0" />
                      Nano Banana Pro
                    </span>
                  </SelectItem>
                  <SelectItem value="nanoBanana2">
                    <span className="flex items-center gap-2">
                      <Atom className="h-4 w-4 shrink-0" />
                      Nano Banana 2
                    </span>
                  </SelectItem>
                  <SelectItem value="gptImage15">
                    <span className="flex items-center gap-2">
                      <Bot className="h-4 w-4 shrink-0" />
                      GPT Image 1.5
                    </span>
                  </SelectItem>
                  <SelectItem value="gptImage2">
                    <span className="flex items-center gap-2">
                      <Dna className="h-4 w-4 shrink-0" />
                      GPT Image 2
                    </span>
                  </SelectItem>
                  <SelectItem value="seedreamT2I">
                    <span className="flex items-center gap-2">
                      <Sprout className="h-4 w-4 shrink-0" />
                      Seedream 5.0 Pro
                    </span>
                  </SelectItem>
                  <SelectItem value="grokImagine">
                    <span className="flex items-center gap-2">
                      <Brain className="h-4 w-4 shrink-0" />
                      Grok Imagine
                    </span>
                  </SelectItem>
                  {hasRefImages ? (
                    <>
                      <SelectItem value="wanEdit">
                        <span className="flex items-center gap-2">
                          <Waves className="h-4 w-4 shrink-0" />
                          WAN 2.7 Edit
                        </span>
                      </SelectItem>
                      <SelectItem value="wanProEdit">
                        <span className="flex items-center gap-2">
                          <Gem className="h-4 w-4 shrink-0" />
                          WAN 2.7 Pro Edit
                        </span>
                      </SelectItem>
                    </>
                  ) : (
                    <>
                      <SelectItem value="wanT2I">
                        <span className="flex items-center gap-2">
                          <Waves className="h-4 w-4 shrink-0" />
                          WAN 2.7
                        </span>
                      </SelectItem>
                      <SelectItem value="flux2Flex">
                        <span className="flex items-center gap-2">
                          <Type className="h-4 w-4 shrink-0" />
                          Flux 2 Flex
                        </span>
                      </SelectItem>
                      <SelectItem value="fluxKontextMax">
                        <span className="flex items-center gap-2">
                          <Target className="h-4 w-4 shrink-0" />
                          FLUX.1 Kontext [max]
                        </span>
                      </SelectItem>
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Clone active banner */}
          {selectedLoraUrl && activeClone && (
            <div className="space-y-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  {activeClone.thumbnailUrl && (
                    <img
                      src={activeClone.thumbnailUrl}
                      alt={activeClone.name}
                      className="h-12 w-12 rounded-lg border border-primary/30 object-cover"
                    />
                  )}
                  <div>
                    <div className="flex items-center gap-2">
                      <Crown className="h-4 w-4 text-primary" />
                      <span className="font-medium text-foreground">
                        Clone: {activeClone.name}
                      </span>
                    </div>
                    {loraTriggerPhrase && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        Trigger:{" "}
                        <code className="rounded bg-muted px-1">
                          {loraTriggerPhrase}
                        </code>
                      </p>
                    )}
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    clearActiveClone();
                    v2Toast({ title: "Clone deselected" });
                  }}
                >
                  Clear
                </Button>
              </div>
              <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                Your Clone automatically uses FLUX Dev with LoRA (best for
                identity preservation). Other models are hidden while Clone is
                active.
              </p>
            </div>
          )}

          {/* Aspect ratio */}
          <div className="space-y-2">
            <Label>Aspect Ratio</Label>
            <Select
              value={aspectRatio}
              onValueChange={(v) => setAspectRatio(v as AspectRatio)}
              disabled={loading}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={portalClass} style={{ zoom: scale }}>
                {(selectedLoraUrl
                  ? (["1:1", "16:9", "9:16", "4:3", "3:4"] as AspectRatio[])
                  : supportedRatios
                ).map((r) => (
                  <SelectItem key={r} value={r}>
                    {ratioLabel(r)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Ruler className="h-3.5 w-3.5 shrink-0" />
              Choose the shape of your image
            </p>
          </div>

          {/* Reference images */}
          <div className="space-y-2">
            <Label>Reference Images (Optional — add up to 5 to combine)</Label>

            {uploadedImages.length > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {uploadedImages.length}/5 images for combining
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setUploadedImages([])}
                    className="text-xs"
                  >
                    Clear All
                  </Button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {uploadedImages.map((img, idx) => (
                    <div key={idx} className="group relative">
                      <img
                        src={img}
                        alt={`Image ${idx + 1}`}
                        className="aspect-square w-full rounded-lg border border-border object-cover"
                      />
                      <Button
                        variant="destructive"
                        size="icon"
                        onClick={() => handleRemoveMultiImage(idx)}
                        className="absolute right-1 top-1 h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </Button>
                      <span className="absolute bottom-1 left-1 rounded bg-foreground/60 px-1 text-xs text-background">
                        {idx + 1}
                      </span>
                    </div>
                  ))}
                  {uploadedImages.length < 5 && (
                    <label className="flex aspect-square cursor-pointer items-center justify-center rounded-lg border-2 border-dashed border-border transition-colors hover:border-primary/50">
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => handleImageUpload(e, "multi")}
                        className="hidden"
                      />
                      <span className="text-2xl text-muted-foreground">+</span>
                    </label>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setLibraryDialogTarget("multi");
                      setLibraryDialogOpen(true);
                    }}
                    disabled={loading || uploadedImages.length >= 5}
                  >
                    + From My Library
                  </Button>
                  <p className="flex flex-1 items-start gap-1.5 text-xs text-muted-foreground">
                    <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Use prompts like "combine into a collage" or "blend these
                    images"
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed border-border px-4 py-3 text-sm text-muted-foreground transition-colors hover:border-primary/50">
                  <ImagePlus className="h-4 w-4" />
                  Upload images
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => handleImageUpload(e, "multi")}
                    className="hidden"
                  />
                </label>
                <Button
                  variant="outline"
                  onClick={() => {
                    setLibraryDialogTarget("multi");
                    setLibraryDialogOpen(true);
                  }}
                  disabled={loading}
                >
                  My Images
                </Button>
              </div>
            )}
          </div>

          {/* Prompt */}
          <div className="space-y-2">
            <Label>Prompt</Label>
            <div className="relative">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Enter your image prompt or upload an image to edit..."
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

          <Button
            onClick={handleGenerate}
            disabled={loading || !prompt.trim()}
            className="w-full gap-2 py-6 text-base font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-5 w-5" />
                Generate Image
              </>
            )}
          </Button>

          {/* Clone manager link */}
          {!selectedLoraUrl && (
            <div className="flex items-center justify-between rounded-lg border border-border bg-card p-4">
              <div>
                <p className="text-sm font-medium text-foreground">
                  No Clone Selected
                </p>
                <p className="text-xs text-muted-foreground">
                  Train and select a Clone to generate personalized images
                </p>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link to="/v2/clones">Manage Clones</Link>
              </Button>
            </div>
          )}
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
                <p className="text-muted-foreground">
                  Generating your content...
                </p>
              </div>
            </div>
          ) : output ? (
            <div className="space-y-4">
              <img
                src={output}
                alt="Generated"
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
              icon={ImagePlus}
              title="Nothing generated yet"
              description="Your generated image will appear here."
            />
          )}
        </CardContent>
      </Card>

      <V2ImageLibraryDialog
        open={libraryDialogOpen}
        onOpenChange={setLibraryDialogOpen}
        onSelectImage={handleLibraryImageSelect}
        onSelectImages={handleLibraryMultiImageSelect}
        multiSelect={libraryDialogTarget === "multi"}
        maxImages={5 - uploadedImages.length}
        excludeUrls={libraryDialogTarget === "multi" ? uploadedImages : []}
        title={
          libraryDialogTarget === "multi"
            ? "Select Images to Combine"
            : "Select Image"
        }
        description={
          libraryDialogTarget === "multi"
            ? "Choose multiple images from your library to combine"
            : "Choose an image from your library"
        }
      />

      {/* Content policy violation modal (ported) */}
      <AlertDialog
        open={contentPolicyError?.isOpen || false}
        onOpenChange={(open) => !open && setContentPolicyError(null)}
      >
        <AlertDialogContent
          className={cn(portalClass, "max-w-lg")}
          style={{ zoom: scale }}
        >
          <AlertDialogHeader>
            <div className="mb-4 flex justify-center">
              <div className="rounded-full bg-destructive/10 p-3">
                <AlertTriangle className="h-10 w-10 text-destructive" />
              </div>
            </div>
            <AlertDialogTitle className="text-center text-xl">
              Content Policy Violation
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-4 text-center">
                <p className="text-muted-foreground">
                  Image generation was declined because the request may violate
                  content guidelines.
                </p>
                <div className="rounded-lg bg-muted p-4 text-left">
                  <p className="mb-2 font-medium text-foreground">
                    AI Response:
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {contentPolicyError?.explanation ||
                      "The AI model declined to generate this content."}
                  </p>
                </div>
                <div className="text-left text-sm">
                  <p className="mb-2 font-medium text-foreground">
                    Common reasons for decline:
                  </p>
                  <ul className="list-inside list-disc space-y-1 text-muted-foreground">
                    <li>Content depicting real public figures or celebrities</li>
                    <li>Explicit, violent, or harmful imagery</li>
                    <li>Copyright-protected characters or brands</li>
                    <li>Content that could be used for deception</li>
                    <li>Requests that violate safety guidelines</li>
                  </ul>
                </div>
                <p className="flex items-start justify-center gap-1.5 text-sm italic text-muted-foreground">
                  <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  Tip: Try modifying your prompt to avoid these categories and
                  try again.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:justify-center">
            <AlertDialogAction
              onClick={() => setContentPolicyError(null)}
              className="min-w-[150px]"
            >
              I Understand
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
