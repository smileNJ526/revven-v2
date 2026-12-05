import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Upload,
  Loader2,
  Download,
  Check,
  Clock,
  Image as ImageIcon,
  Camera,
  Wand2,
} from "lucide-react";
import { format } from "date-fns";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { downloadImage } from "@/lib/image-utils";
import {
  extractContentPolicyError,
} from "@/utils/contentPolicyError";
import { ToolShell } from "@/components/v2/ToolShell";
import { useV2Theme } from "@/hooks/v2-theme";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2ContentPolicyModal } from "@/components/v2/morphme/V2ContentPolicyModal";

/**
 * v2 port of src/pages/MorphMe.tsx
 * (Tools greater-than "Morph Me"; v1 route "/morph-me", v2 route "/v2/morph-me").
 *
 * Strict behavior parity (backend OUT OF SCOPE - edge fns / tables / payloads /
 * polling intervals reused verbatim):
 *  - Beast/Elite gate: same is_beast || is_elite check, same copy.
 *  - Styles: loaded from `morph_styles` (is_active, order display_order asc),
 *    queryKey ["morph-styles"], same mapping.
 *  - History: `user_images` where model_used = "morph-me", queryKey
 *    ["morph-history", user.id], order created_at desc.
 *  - Upload: 10MB validation, FileReader base64, camera capture + gallery.
 *  - Generate: invoke "morph-image" with { imageData, prompt }; on error runs
 *    extractContentPolicyError -> content-policy modal, else throws. Polls
 *    "check-image-status" (model "morphGptImage15"), 60 attempts, 1500ms first
 *    3 then 2500ms. Auto-saves via saveOutputToLibrary (uploads base64 to
 *    user-images bucket then inserts user_images row), invalidates
 *    ["userImages"] + ["morph-history"].
 *  - Downloads use downloadImage (png/jpg) exactly as v1.
 *
 * Restyle only: wrapped in the ToolShell chrome; v1 useToast -> v2Toast;
 * ContentPolicyModal ported to a tokenized v2 AlertDialog re-themed via a
 * useV2Theme-derived portalClass. No confirmations added (v1 has none). v1 files
 * untouched.
 */

export default function V2MorphMe() {
  return (
    <ToolShell
      icon={<Wand2 className="h-5 w-5" />}
      title="Morph Me"
      subtitle="Transform your selfie into striking AI art styles"
    >
      <V2MorphMeContent />
    </ToolShell>
  );
}

function V2MorphMeContent() {
  const queryClient = useQueryClient();
  const { isDark } = useV2Theme();
  const portalClass = cn("v2-theme", isDark && "dark");

  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [, setUploadedFile] = useState<File | null>(null);
  const [transformedImage, setTransformedImage] = useState<string | null>(null);
  const [isTransforming, setIsTransforming] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState<string | null>(null);
  const [outputSaved, setOutputSaved] = useState(false);
  const [contentPolicyError, setContentPolicyError] = useState<{
    isOpen: boolean;
    explanation: string;
  } | null>(null);
  const savingRef = useRef(false);

  const { user } = useAuth();
  const { data: profile } = useUserProfile();

  // Morph history query
  const { data: morphHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ["morph-history", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from("user_images")
        .select("id, image_url, title, created_at")
        .eq("user_id", user.id)
        .eq("model_used", "morph-me")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  const { data: styleOptions = [], isLoading: stylesLoading } = useQuery({
    queryKey: ["morph-styles"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("morph_styles")
        .select("*")
        .eq("is_active", true)
        .order("display_order", { ascending: true });

      if (error) throw error;

      return data.map((style) => ({
        id: style.id,
        name: style.name,
        thumbnail: style.thumbnail_url,
        prompt: style.prompt,
      }));
    },
  });

  const saveOutputToLibrary = async (imageUrl: string, styleName: string) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();
      if (!authUser) return;

      let publicUrl = imageUrl;

      // If base64, upload to storage first
      if (imageUrl.startsWith("data:")) {
        const base64Data = imageUrl.split(",")[1];
        const mimeMatch = imageUrl.match(/data:([^;]+);/);
        const mimeType = mimeMatch?.[1] || "image/png";
        const ext =
          mimeType.includes("jpeg") || mimeType.includes("jpg")
            ? "jpg"
            : "png";
        const fileName = `${authUser.id}/morph-${Date.now()}.${ext}`;

        const byteString = atob(base64Data);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: mimeType });

        const { error: uploadError } = await supabase.storage
          .from("user-images")
          .upload(fileName, blob, { contentType: mimeType, upsert: false });

        if (uploadError) {
          console.error("Morph auto-save upload error:", uploadError);
          return;
        }

        const { data: urlData } = supabase.storage
          .from("user-images")
          .getPublicUrl(fileName);
        publicUrl = urlData.publicUrl;
      }

      const { error: insertError } = await supabase
        .from("user_images")
        .insert({
          user_id: authUser.id,
          image_url: publicUrl,
          title: `Morph Me - ${styleName}`,
          prompt_used: `Morph Me style: ${styleName}`,
          model_used: "morph-me",
        });

      if (insertError) {
        console.error("Morph auto-save insert error:", insertError);
        return;
      }

      setOutputSaved(true);
      queryClient.invalidateQueries({ queryKey: ["userImages"] });
      queryClient.invalidateQueries({ queryKey: ["morph-history"] });
    } catch (err) {
      console.error("Morph auto-save failed:", err);
    } finally {
      savingRef.current = false;
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        v2Toast.error({
          title: "File too large",
          description: "Please upload an image smaller than 10MB",
        });
        return;
      }

      setUploadedFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result as string);
        setTransformedImage(null);
        setSelectedStyle(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDownload = async (fmt: "png" | "jpg") => {
    if (!transformedImage) return;

    try {
      const filename = `morph-me-${Date.now()}`;
      await downloadImage(transformedImage, filename, fmt);
      v2Toast({
        title: "Download started",
        description: `Your transformed image is being downloaded as ${fmt.toUpperCase()}`,
      });
    } catch (error) {
      v2Toast.error({
        title: "Download failed",
        description: "Failed to download image",
      });
    }
  };

  const pollMorphResult = async (requestId: string): Promise<string> => {
    for (let attempt = 0; attempt < 60; attempt++) {
      await new Promise((resolve) =>
        setTimeout(resolve, attempt < 3 ? 1500 : 2500),
      );

      const { data, error } = await supabase.functions.invoke(
        "check-image-status",
        {
          body: { requestId, model: "morphGptImage15" },
        },
      );

      if (error) throw error;
      if (data?.status === "success" && data?.imageUrl) return data.imageUrl;
      if (data?.status === "failed")
        throw new Error(data.error || "Morph transformation failed");
    }

    throw new Error(
      "The transformation is taking longer than expected. Please try again in a moment.",
    );
  };

  const handleStyleSelect = async (style: {
    id: string;
    name: string;
    thumbnail: string;
    prompt: string;
  }) => {
    if (!uploadedImage) {
      v2Toast.error({
        title: "No image uploaded",
        description: "Please upload a selfie first",
      });
      return;
    }

    setSelectedStyle(style.id);
    setIsTransforming(true);
    setTransformedImage(null);

    try {
      const { data, error } = await supabase.functions.invoke("morph-image", {
        body: {
          imageData: uploadedImage,
          prompt: style.prompt,
        },
      });

      if (error) {
        // Check for content policy violation
        const policyError = await extractContentPolicyError(error);
        if (policyError) {
          setContentPolicyError({
            isOpen: true,
            explanation: policyError.explanation,
          });
          return; // Don't throw, modal will handle it
        }
        throw error;
      }

      const imageUrl =
        data?.image ||
        (data?.status === "processing" && data?.requestId
          ? await pollMorphResult(data.requestId)
          : null);

      if (imageUrl) {
        setTransformedImage(imageUrl);
        setOutputSaved(false);
        v2Toast.success({
          title: "Transformation complete!",
          description: `Your selfie has been transformed into ${style.name} style`,
        });
        // Auto-save to library
        saveOutputToLibrary(imageUrl, style.name);
      }
    } catch (error) {
      console.error("Transformation error:", error);
      const { getFriendlyErrorMessage } = await import(
        "@/utils/friendly-errors"
      );
      v2Toast.error({
        title: "Transformation failed",
        description: getFriendlyErrorMessage(
          error instanceof Error ? error.message : null,
          "Morph",
        ),
      });
    } finally {
      setIsTransforming(false);
    }
  };

  const isBeastOrElite = profile?.is_beast || profile?.is_elite;

  if (!isBeastOrElite) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert className="border-primary/30 bg-card/40 backdrop-blur-xl">
          <AlertDescription>
            Morph Me is a Beast Mode exclusive feature. Upgrade to Beast Mode to
            transform your selfies into amazing artistic styles!
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-background">
      <div className="mx-auto max-w-6xl">
        {/* Upload Section */}
        <Card className="mb-8 border-primary/30 bg-card/40 p-6 backdrop-blur-xl">
          <div className="flex flex-col items-center justify-center">
            {!uploadedImage ? (
              <div className="w-full space-y-4">
                {/* Take Photo button (mobile camera) */}
                <label className="block w-full cursor-pointer">
                  <div className="flex flex-col items-center justify-center rounded-sm border-2 border-dashed border-primary/50 bg-primary/5 p-8 transition-colors hover:border-primary">
                    <Camera className="mb-4 h-12 w-12 text-primary" aria-hidden />
                    <p className="mb-2 text-lg font-medium">Take a Photo</p>
                    <p className="text-sm text-muted-foreground">
                      Use your camera to snap a selfie
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    capture="user"
                    className="hidden"
                    aria-label="Take a photo with your camera"
                    onChange={handleImageUpload}
                  />
                </label>

                {/* Upload from gallery/files */}
                <label className="block w-full cursor-pointer">
                  <div className="flex flex-col items-center justify-center rounded-sm border-2 border-dashed border-primary/30 p-8 transition-colors hover:border-primary/50">
                    <Upload
                      className="mb-3 h-10 w-10 text-muted-foreground"
                      aria-hidden
                    />
                    <p className="mb-1 text-base font-medium">
                      Upload from Gallery
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Select an existing photo (max 10MB)
                    </p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    aria-label="Upload a photo from your gallery"
                    onChange={handleImageUpload}
                  />
                </label>
              </div>
            ) : (
              <div className="w-full space-y-4">
                <div className="flex justify-center">
                  <img
                    src={uploadedImage}
                    alt="Uploaded selfie"
                    className="w-full max-w-md rounded-sm shadow-lg"
                  />
                </div>
                <Button
                  variant="outline"
                  onClick={() => {
                    setUploadedImage(null);
                    setUploadedFile(null);
                    setTransformedImage(null);
                    setSelectedStyle(null);
                  }}
                  className="w-full"
                >
                  Upload Different Image
                </Button>
              </div>
            )}
          </div>
        </Card>

        {/* Transformed Image */}
        {transformedImage && (
          <Card className="mb-8 border-primary/30 bg-card/40 p-6 backdrop-blur-xl">
            <h2 className="mb-4 text-2xl font-bold">Your Transformed Selfie</h2>
            <div className="flex flex-col items-center gap-4">
              <img
                src={transformedImage}
                alt="Transformed selfie"
                className="w-full max-w-md rounded-sm shadow-lg"
              />
              <div className="flex w-full max-w-md gap-2">
                <Button
                  onClick={() => handleDownload("png")}
                  variant="outline"
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  PNG
                </Button>
                <Button
                  onClick={() => handleDownload("jpg")}
                  variant="outline"
                  className="flex-1 gap-2"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  JPG
                </Button>
              </div>
              {outputSaved && (
                <p className="flex items-center gap-1 text-sm text-primary">
                  <Check className="h-4 w-4" aria-hidden />
                  Saved to Library
                </p>
              )}
            </div>
          </Card>
        )}

        {/* Style Options */}
        {uploadedImage && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold">Choose a Style</h2>
            {stylesLoading ? (
              <div className="flex justify-center py-8">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              </div>
            ) : styleOptions.length === 0 ? (
              <p className="py-8 text-center text-muted-foreground">
                No styles available at the moment.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {styleOptions.map((style) => (
                  <Card
                    key={style.id}
                    className={cn(
                      "cursor-pointer overflow-hidden border-primary/30 bg-card/40 backdrop-blur-xl transition-all hover:scale-105 hover:border-primary/50",
                      selectedStyle === style.id &&
                        isTransforming &&
                        "ring-2 ring-primary",
                    )}
                    onClick={() => handleStyleSelect(style)}
                  >
                    <div className="aspect-square overflow-hidden bg-muted/30">
                      <img
                        src={style.thumbnail}
                        alt={style.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="mb-1 text-lg font-semibold">
                        {style.name}
                      </h3>
                      {selectedStyle === style.id && isTransforming && (
                        <div className="flex items-center gap-2 text-primary">
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                          <span className="text-sm">Transforming...</span>
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Morph History */}
        <div className="mt-12 space-y-4">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-primary" aria-hidden />
            <h2 className="text-2xl font-bold">My Morph History</h2>
          </div>
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
            </div>
          ) : morphHistory.length === 0 ? (
            <Card className="border-primary/30 bg-card/40 p-8 text-center backdrop-blur-xl">
              <ImageIcon
                className="mx-auto mb-3 h-12 w-12 text-muted-foreground"
                aria-hidden
              />
              <p className="text-muted-foreground">
                No morph history yet. Transform a selfie to get started!
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {morphHistory.map((item) => (
                <Card
                  key={item.id}
                  className="group overflow-hidden border-primary/30 bg-card/40 backdrop-blur-xl"
                >
                  <div className="aspect-square overflow-hidden bg-muted/30">
                    <img
                      src={item.image_url}
                      alt={item.title || "Morph result"}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                  <div className="space-y-1 p-3">
                    <p className="truncate text-sm font-medium">
                      {item.title?.replace("Morph Me - ", "") || "Untitled"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(item.created_at), "MMM d, yyyy")}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-1 w-full gap-1"
                      onClick={() =>
                        downloadImage(item.image_url, `morph-${item.id}`, "png")
                      }
                    >
                      <Download className="h-3 w-3" aria-hidden />
                      Download
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Content Policy Violation Modal */}
      <V2ContentPolicyModal
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ""}
        featureType="morph"
        portalClass={portalClass}
      />
    </div>
  );
}
