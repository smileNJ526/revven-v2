import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  ImageIcon,
  Info,
  Loader2,
  Trash2,
  Upload,
  User,
  X,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useClone, type CloneInfo } from "@/contexts/CloneContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useQuery } from "@tanstack/react-query";
import { extractFriendlyError } from "@/utils/friendly-errors";

import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { V2TierGate } from "@/components/v2/tier-lock/V2TierLock";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 Clones — full clone training / management page. Ported 1:1 from v1
 * (src/pages/Clones.tsx + src/components/LoraTrainer.tsx + LoraManager.tsx):
 *   - training/creation flow (train-lora edge function, lora-training bucket,
 *     trained_loras insert, image validation 10-15 imgs, 5MB, jpeg/png/webp/heic)
 *   - status display + polling (check-lora-status every 30s while training,
 *     trainingCount poll every 30s, fix-clone-thumbnail auto-repair)
 *   - management actions (delete via AlertDialog, thumbnail upload to
 *     user-images bucket, select-for-use → CloneContext + navigate to Creator)
 *   - clone-generated image gallery (user_images matching [Clone]/trigger phrase)
 *
 * Page gating mirrors v1 exactly:
 *   isProOrAdmin = is_beast || is_admin || is_elite
 *   → hasTier(profile, "elite", { adminOverride: true }) via <V2TierGate>.
 * Restyle only; queries/RPCs/edge-functions/buckets/payloads unchanged.
 */

export default function V2Clones() {
  return (
    <V2Layout>
      <V2ClonesContent />
    </V2Layout>
  );
}

function V2ClonesContent() {
  const { user } = useAuth();
  const { data: profile } = useUserProfile();
  const { activeClone, setActiveClone } = useClone();
  const navigate = useNavigate();

  const [loraRefreshTrigger, setLoraRefreshTrigger] = useState(0);
  const [trainingCount, setTrainingCount] = useState(0);
  const [selectedImage, setSelectedImage] = useState<{
    url: string;
    title: string;
    prompt: string;
  } | null>(null);

  // Unmount-safe guard for the trainingCount polling loop.
  const cancelledRef = useRef(false);
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // Check for training LoRAs (v1: every 30s).
  useEffect(() => {
    const checkTrainingStatus = async () => {
      if (!user?.id) return;
      const { data, error } = await supabase
        .from("trained_loras")
        .select("id, status")
        .eq("user_id", user.id)
        .eq("status", "training");
      if (!error && data && !cancelledRef.current) setTrainingCount(data.length);
    };
    checkTrainingStatus();
    const interval = setInterval(checkTrainingStatus, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Fetch user's trained clones to get trigger phrases.
  const { data: trainedClones } = useQuery({
    queryKey: ["trainedClones", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data } = await supabase
        .from("trained_loras")
        .select("id, name, trigger_phrase, thumbnail_url, created_at")
        .eq("user_id", user.id)
        .eq("status", "completed");
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Fetch clone-generated images.
  const { data: cloneImages, isLoading: imagesLoading } = useQuery({
    queryKey: ["cloneImages", user?.id, trainedClones],
    queryFn: async () => {
      if (!user?.id || !trainedClones?.length) return [];

      const triggerPhrases = trainedClones
        .map((c) => c.trigger_phrase)
        .filter((t): t is string => !!t && t.trim().length > 0);

      // Primary matching: [Clone] tag OR trigger phrase in prompt
      const filterParts: string[] = ["title.ilike.%[Clone]%"];
      triggerPhrases.forEach((tp) =>
        filterParts.push(`prompt_used.ilike.%${tp}%`),
      );

      const { data: primaryMatches } = await supabase
        .from("user_images")
        .select("id, image_url, prompt_used, model_used, created_at, title")
        .eq("user_id", user.id)
        .or(filterParts.join(","))
        .order("created_at", { ascending: false })
        .limit(50);

      if (primaryMatches && primaryMatches.length > 0) {
        return primaryMatches;
      }

      // Legacy fallback for older clones without trigger phrases/tags
      if (triggerPhrases.length === 0) {
        const earliestCloneCreatedAt = trainedClones
          .map((clone) => clone.created_at)
          .filter((createdAt): createdAt is string => !!createdAt)
          .sort()[0];

        let fallbackQuery = supabase
          .from("user_images")
          .select("id, image_url, prompt_used, model_used, created_at, title")
          .eq("user_id", user.id)
          .in("model_used", ["Nano Banana Pro", "Nano Banana 2", "Nano Banana"])
          .order("created_at", { ascending: false })
          .limit(50);

        if (earliestCloneCreatedAt) {
          fallbackQuery = fallbackQuery.gte(
            "created_at",
            earliestCloneCreatedAt,
          );
        }

        const { data: fallbackMatches } = await fallbackQuery;
        return fallbackMatches || [];
      }

      return [];
    },
    enabled: !!user?.id && !!trainedClones && trainedClones.length > 0,
  });

  const handleSelectLora = (clone: CloneInfo) => {
    setActiveClone(clone);
    sessionStorage.setItem("creator-active-tab", "image");
    v2Toast.success({
      title: `Clone "${clone.name}" selected! Navigating to Creator Studio...`,
    });
    setTimeout(() => navigate("/v2/creator?tab=image"), 500);
  };

  const handleDownloadImage = async (url: string, filename: string) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(url, "_blank");
    }
  };

  return (
    <V2TierGate
      profile={profile}
      requiredTier="elite"
      featureName="Clone Myself"
      description="Clone training is available for Elite and Beast members. Train personalized AI models on your photos to generate custom images."
      adminOverride
      fullPage={false}
    >
      <main className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="mb-8">
          <div className="flex items-center gap-2">
            <Crown className="h-6 w-6 text-primary" aria-hidden />
            <h1 className="text-[26px] leading-tight sm:text-3xl md:text-[32px]">
              Clone Myself
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Train personalized AI models on your photos to generate images of
            yourself.
          </p>
        </div>

        <div className="space-y-6">
          {trainingCount > 0 && (
            <Card className="border-warning bg-warning/10">
              <CardContent className="flex items-start gap-3 p-4">
                <Loader2
                  className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-warning"
                  aria-hidden
                />
                <p className="text-sm">
                  <span className="font-medium">
                    {trainingCount} Clone{trainingCount > 1 ? "s" : ""} training
                    in background
                  </span>
                  <span className="ml-2 text-muted-foreground">
                    Training typically takes 10-20 minutes. You can continue
                    using the app while training completes.
                  </span>
                </p>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardContent className="space-y-2 p-6">
              <h2 className="text-lg font-semibold">
                How Clone Training Works
              </h2>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li>
                  • Upload 10-30 clear photos of yourself in various poses,
                  lighting conditions, and angles
                </li>
                <li>
                  • The AI will train a personalized model (LoRA) that learns
                  your unique features
                </li>
                <li>
                  • Training takes 10-20 minutes and produces a reusable model
                </li>
                <li>
                  • Use your trained Clone in Creator Studio to generate
                  unlimited images of yourself
                </li>
                <li>
                  • Optional: Add a trigger phrase to activate your Clone in
                  prompts
                </li>
              </ul>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <V2LoraTrainer
              onTrainingComplete={() =>
                setLoraRefreshTrigger((prev) => prev + 1)
              }
            />
            <V2LoraManager
              onSelectLora={handleSelectLora}
              selectedLoraId={activeClone?.id}
              refreshTrigger={loraRefreshTrigger}
            />
          </div>

          {/* Clone-generated image gallery */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ImageIcon className="h-5 w-5" aria-hidden />
                Clone Gallery
              </CardTitle>
              <CardDescription>
                Images generated with your trained Clones
              </CardDescription>
            </CardHeader>
            <CardContent>
              {imagesLoading ? (
                <div className="flex justify-center py-8">
                  <Loader2
                    className="h-6 w-6 animate-spin text-muted-foreground"
                    aria-hidden
                  />
                </div>
              ) : !cloneImages || cloneImages.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No clone images yet. Generate images with a selected Clone in
                  Creator Studio.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {cloneImages.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() =>
                        setSelectedImage({
                          url: img.image_url,
                          title: img.title || "Clone image",
                          prompt: img.prompt_used || "",
                        })
                      }
                      className="group relative aspect-square overflow-hidden rounded-lg border border-border focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <img
                        src={img.image_url}
                        alt={img.title || "Clone generated image"}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        loading="lazy"
                      />
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* Image preview dialog */}
      <V2ImagePreviewDialog
        selectedImage={selectedImage}
        onClose={() => setSelectedImage(null)}
        onDownload={handleDownloadImage}
      />
    </V2TierGate>
  );
}

/* ------------------------------- Image preview ------------------------------ */

function V2ImagePreviewDialog({
  selectedImage,
  onClose,
  onDownload,
}: {
  selectedImage: { url: string; title: string; prompt: string } | null;
  onClose: () => void;
  onDownload: (url: string, filename: string) => void;
}) {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  return (
    <Dialog open={!!selectedImage} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className={cn(portalClass, "max-w-3xl p-2 sm:p-4")}
        style={{ zoom: scale }}
      >
        <DialogTitle className="sr-only">{selectedImage?.title}</DialogTitle>
        {selectedImage && (
          <div className="space-y-3">
            <img
              src={selectedImage.url}
              alt={selectedImage.title}
              className="max-h-[70vh] w-full rounded-lg object-contain"
            />
            <div className="flex items-center justify-between gap-2 px-1">
              <p
                className="flex-1 truncate text-xs text-muted-foreground"
                title={selectedImage.prompt}
              >
                {selectedImage.prompt.substring(0, 100) || "Clone image"}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 gap-1.5"
                onClick={() =>
                  onDownload(selectedImage.url, "clone-image.png")
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden />
                Download
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Trainer ---------------------------------- */

const MAX_FILE_SIZE_MB = 5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

function V2LoraTrainer({
  onTrainingComplete,
}: {
  onTrainingComplete: () => void;
}) {
  const [images, setImages] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [triggerPhrase, setTriggerPhrase] = useState("");
  const [steps, setSteps] = useState(2000);
  const [learningRate] = useState(0.00009);
  const [isTraining, setIsTraining] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const trainingInProgress = useRef(false);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);

    const validTypeImages = files.filter((file) => {
      if (ALLOWED_TYPES.includes(file.type)) return true;
      const ext = file.name.toLowerCase().split(".").pop();
      if (ext === "heic" || ext === "heif") return true;
      return false;
    });
    const invalidTypeCount = files.length - validTypeImages.length;

    if (invalidTypeCount > 0) {
      v2Toast.error({
        title: "Invalid file type",
        description: `${invalidTypeCount} file(s) skipped. Only JPEG, PNG, WebP, and HEIC images are allowed.`,
      });
    }

    const validSizeImages = validTypeImages.filter(
      (file) => file.size <= MAX_FILE_SIZE_BYTES,
    );
    const oversizedCount = validTypeImages.length - validSizeImages.length;

    if (oversizedCount > 0) {
      v2Toast.error({
        title: "File too large",
        description: `${oversizedCount} image(s) skipped. Maximum file size is ${MAX_FILE_SIZE_MB}MB per image.`,
      });
    }

    if (validSizeImages.length + images.length > 15) {
      v2Toast.error({
        title: "Too many images",
        description: "Maximum 15 images allowed for training",
      });
      return;
    }

    setImages((prev) => [...prev, ...validSizeImages].slice(0, 15));
  };

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleTrain = async () => {
    if (trainingInProgress.current) {
      console.log("Training already in progress, ignoring duplicate click");
      return;
    }

    if (images.length < 10) {
      v2Toast.error({
        title: "Not enough images",
        description: "Please upload at least 10 images for best results",
      });
      return;
    }

    if (!name.trim()) {
      v2Toast.error({
        title: "Name required",
        description: "Please give your LoRA a name",
      });
      return;
    }

    trainingInProgress.current = true;
    setIsTraining(true);
    setUploadProgress(0);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        throw new Error("You must be logged in to train a Clone");
      }

      console.log("Starting training for user:", user.id);

      const { data: loraRecord, error: insertError } = await supabase
        .from("trained_loras")
        .insert({
          user_id: user.id,
          name: name.trim(),
          trigger_phrase: triggerPhrase.trim() || null,
          training_steps: steps,
          learning_rate: learningRate,
          status: "training",
          lora_url: "",
        })
        .select()
        .single();

      if (insertError) throw insertError;

      const imagePaths: string[] = [];
      const getExtension = (file: File) => {
        const ext = file.name.toLowerCase().split(".").pop();
        if (ext === "heic" || ext === "heif") return "heic";
        switch (file.type) {
          case "image/jpeg":
            return "jpg";
          case "image/png":
            return "png";
          case "image/webp":
            return "webp";
          default:
            return "jpg";
        }
      };

      const uploadPromises = images.map(async (image, index) => {
        const ext = getExtension(image);
        const fileName = `${user.id}/${loraRecord.id}/${Date.now()}_${index}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("lora-training")
          .upload(fileName, image, {
            contentType: image.type,
          });

        if (uploadError) throw uploadError;
        imagePaths.push(fileName);
        setUploadProgress(((index + 1) / images.length) * 50);
      });

      await Promise.all(uploadPromises);

      const { data: functionData, error: functionError } =
        await supabase.functions.invoke("train-lora", {
          body: {
            loraId: loraRecord.id,
            imagePaths,
            name: name.trim(),
            triggerPhrase: triggerPhrase.trim() || null,
            steps,
            learningRate,
          },
        });

      if (functionError) {
        console.error("Edge function error:", functionError);
        const msg = await extractFriendlyError(functionError, "Clone training");
        throw new Error(msg);
      }

      if (functionData?.error) {
        console.error("Training API error:", functionData.error);
        throw new Error(functionData.error);
      }

      console.log("Training started successfully:", functionData);

      v2Toast.success({
        title: "Training started!",
        description:
          "Your Clone is being trained. This may take 10-20 minutes.",
      });

      setImages([]);
      setName("");
      setTriggerPhrase("");
      setUploadProgress(100);
      onTrainingComplete();
    } catch (error: any) {
      console.error("Training error:", error);
      const errorMessage = error.message || "An unexpected error occurred";
      v2Toast.error({
        title: "Training failed",
        description: errorMessage,
      });
      console.error("Full error details:", error);
    } finally {
      trainingInProgress.current = false;
      setIsTraining(false);
      setUploadProgress(0);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          Train New Clone
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  tabIndex={0}
                  className="inline-flex rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Training tips"
                >
                  <Info
                    className="h-4 w-4 text-muted-foreground"
                    aria-hidden
                  />
                </span>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>
                  Train a personalized AI model on your photos. Upload 10-15
                  clear images of yourself in various lighting and angles for
                  best results.
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
        <CardDescription>
          Create a custom AI model trained on your photos
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="lora-name">Clone Name</Label>
          <Input
            id="lora-name"
            placeholder="e.g., My Portrait Style"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={isTraining}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="trigger-phrase" className="flex items-center gap-1">
            Trigger Phrase (Optional)
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span
                    tabIndex={0}
                    className="inline-flex rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Trigger phrase info"
                  >
                    <Info
                      className="h-3 w-3 text-muted-foreground"
                      aria-hidden
                    />
                  </span>
                </TooltipTrigger>
                <TooltipContent>
                  <p>
                    A unique word or phrase to activate your LoRA in prompts
                    (e.g., "JOHN_PORTRAIT")
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </Label>
          <Input
            id="trigger-phrase"
            placeholder="e.g., JOHN_PORTRAIT"
            value={triggerPhrase}
            onChange={(e) => setTriggerPhrase(e.target.value)}
            disabled={isTraining}
          />
        </div>

        <div className="space-y-2">
          <Label>Training Steps: {steps}</Label>
          <Slider
            value={[steps]}
            onValueChange={(value) => setSteps(value[0])}
            min={1000}
            max={2500}
            step={100}
            disabled={isTraining}
          />
          <p className="text-xs text-muted-foreground">
            More steps = higher quality but longer training time (recommended:
            1500-2000)
          </p>
        </div>

        <div className="space-y-2">
          <Label>Upload Training Images ({images.length}/15)</Label>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() =>
                document.getElementById("v2-clone-image-upload")?.click()
              }
              disabled={isTraining || images.length >= 15}
              className="w-full gap-2"
            >
              <Upload className="h-4 w-4" aria-hidden />
              Select Images
            </Button>
            <input
              id="v2-clone-image-upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Upload 10-15 clear photos (JPEG, PNG, WebP, or HEIC, max 5MB each)
            in various poses, lighting, and angles.
          </p>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-5 gap-2">
            {images.map((image, index) => (
              <div key={index} className="relative aspect-square">
                <img
                  src={URL.createObjectURL(image)}
                  alt={`Training upload ${index + 1}`}
                  className="h-full w-full rounded-sm object-cover"
                />
                {!isTraining && (
                  <button
                    type="button"
                    onClick={() => removeImage(index)}
                    aria-label={`Remove training image ${index + 1}`}
                    className="absolute -right-2 -top-2 rounded-full bg-destructive p-1 text-destructive-foreground hover:bg-destructive/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="h-3 w-3" aria-hidden />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {isTraining && (
          <div className="space-y-2">
            <Progress value={uploadProgress} />
            <p className="text-center text-sm text-muted-foreground">
              {uploadProgress < 50
                ? "Uploading images..."
                : "Training in progress..."}
            </p>
          </div>
        )}

        <Button
          onClick={handleTrain}
          disabled={isTraining || images.length < 10 || !name.trim()}
          className="w-full gap-2"
        >
          {isTraining ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Training...
            </>
          ) : (
            "Start Training"
          )}
        </Button>

        {!isTraining && images.length >= 10 && !name.trim() && (
          <p className="text-center text-xs text-destructive">
            Enter a Clone Name above to enable training
          </p>
        )}

        {!isTraining && images.length > 0 && images.length < 10 && (
          <p className="text-center text-xs text-destructive">
            Upload at least {10 - images.length} more image
            {10 - images.length !== 1 ? "s" : ""} to start training (
            {images.length}/10 minimum)
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/* --------------------------------- Manager ---------------------------------- */

interface TrainedLora {
  id: string;
  name: string;
  trigger_phrase: string | null;
  lora_url: string;
  status: string;
  error_message: string | null;
  created_at: string;
  completed_at: string | null;
  thumbnail_url: string | null;
}

function V2LoraManager({
  onSelectLora,
  selectedLoraId,
  refreshTrigger,
}: {
  onSelectLora: (clone: CloneInfo) => void;
  selectedLoraId?: string;
  refreshTrigger?: number;
}) {
  const [loras, setLoras] = useState<TrainedLora[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingLoraId, setUploadingLoraId] = useState<string | null>(null);

  // Unmount-safe guard for the polling / thumbnail-fix loops.
  const cancelledRef = useRef(false);
  useEffect(() => {
    cancelledRef.current = false;
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  const fetchLoras = async () => {
    try {
      const { data, error } = await supabase
        .from("trained_loras")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;
      if (!cancelledRef.current) setLoras(data || []);
    } catch (error: any) {
      console.error("Error fetching LoRAs:", error);
      v2Toast.error({
        title: "Failed to load LoRAs",
        description: error.message,
      });
    } finally {
      if (!cancelledRef.current) setIsLoading(false);
    }
  };

  const checkTrainingStatus = async () => {
    try {
      const { error } = await supabase.functions.invoke("check-lora-status");
      if (error) {
        console.error("Error checking training status:", error);
      } else {
        await fetchLoras();
      }
    } catch (error: any) {
      console.error("Error checking training status:", error);
    }
  };

  useEffect(() => {
    fetchLoras();
  }, [refreshTrigger]);

  // Auto-fix missing thumbnails for completed clones.
  useEffect(() => {
    const fixMissingThumbnails = async () => {
      const needsFix = loras.filter(
        (l) => l.status === "completed" && !l.thumbnail_url,
      );
      for (const lora of needsFix) {
        try {
          const { data, error } = await supabase.functions.invoke(
            "fix-clone-thumbnail",
            { body: { loraId: lora.id } },
          );
          if (!error && data?.thumbnailUrl && !cancelledRef.current) {
            setLoras((prev) =>
              prev.map((l) =>
                l.id === lora.id
                  ? { ...l, thumbnail_url: data.thumbnailUrl }
                  : l,
              ),
            );
          }
        } catch (e) {
          console.error("Failed to fix thumbnail for", lora.name, e);
        }
      }
    };
    if (loras.length > 0) fixMissingThumbnails();
  }, [loras.length]);

  // Derive a STABLE boolean so the polling effect only re-runs on the
  // training→not-training transition (not on every loras identity change).
  const hasTrainingLoras = loras.some((lora) => lora.status === "training");

  // Auto-check training status every 30 seconds if there are training LoRAs.
  // Keyed on hasTrainingLoras only: the check-lora-status → fetchLoras refresh
  // mutates `loras` but does NOT flip this boolean while a clone is still
  // training, so the interval keeps ticking strictly every 30s without
  // re-entry or extra immediate checks.
  useEffect(() => {
    if (!hasTrainingLoras) return;

    // ONE immediate check on transition into training state.
    checkTrainingStatus();
    const interval = setInterval(() => {
      checkTrainingStatus();
    }, 30000);

    return () => clearInterval(interval);
  }, [hasTrainingLoras]);

  const deleteLora = async (id: string) => {
    try {
      const { error } = await supabase
        .from("trained_loras")
        .delete()
        .eq("id", id);

      if (error) throw error;

      v2Toast.success({
        title: "Clone deleted",
        description: "Your trained Clone has been removed",
      });

      fetchLoras();
    } catch (error: any) {
      v2Toast.error({
        title: "Failed to delete Clone",
        description: error.message,
      });
    }
  };

  const handleThumbnailUpload = async (loraId: string, file: File) => {
    setUploadingLoraId(loraId);
    try {
      const fileExt = file.name.split(".").pop();
      const filePath = `clone-thumbnails/${loraId}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("user-images")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("user-images").getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("trained_loras")
        .update({ thumbnail_url: publicUrl })
        .eq("id", loraId);

      if (updateError) throw updateError;

      v2Toast.success({ title: "Thumbnail updated!" });
      fetchLoras();
    } catch (error: any) {
      v2Toast.error({ title: "Upload failed", description: error.message });
    } finally {
      setUploadingLoraId(null);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "completed":
        return <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />;
      case "failed":
        return <XCircle className="h-4 w-4 text-destructive" aria-hidden />;
      case "training":
        return <Clock className="h-4 w-4 text-warning" aria-hidden />;
      default:
        return null;
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex justify-center pt-6">
          <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">My Clones</CardTitle>
        <CardDescription>Manage your trained AI models</CardDescription>
      </CardHeader>
      <CardContent>
        {loras.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No trained Clones yet. Train your first one above!
          </p>
        ) : (
          <div className="space-y-3">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && uploadingLoraId) {
                  handleThumbnailUpload(uploadingLoraId, file);
                }
                e.target.value = "";
              }}
            />
            {loras.map((lora) => (
              <div
                key={lora.id}
                className={cn(
                  "rounded-lg border p-3 transition-colors",
                  selectedLoraId === lora.id
                    ? "border-primary bg-primary/10"
                    : lora.status === "training"
                      ? "animate-pulse border-warning bg-warning/5"
                      : "border-border hover:border-primary/50",
                )}
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    className="group relative shrink-0 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => {
                      if (lora.status === "completed") {
                        setUploadingLoraId(lora.id);
                        fileInputRef.current?.click();
                      }
                    }}
                    disabled={lora.status !== "completed"}
                    aria-label={
                      lora.status === "completed"
                        ? `Change thumbnail for ${lora.name}`
                        : undefined
                    }
                  >
                    {lora.thumbnail_url ? (
                      <img
                        src={lora.thumbnail_url}
                        alt={lora.name}
                        className="h-16 w-16 rounded-sm border border-border object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-sm border border-border bg-muted">
                        <User
                          className="h-8 w-8 text-muted-foreground"
                          aria-hidden
                        />
                      </div>
                    )}
                    {lora.status === "completed" && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-sm bg-black/50 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                        <Camera className="h-4 w-4 text-white" aria-hidden />
                      </div>
                    )}
                  </button>
                  <div className="flex flex-1 items-start justify-between gap-2">
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-medium">{lora.name}</h4>
                        <Badge
                          variant="outline"
                          className="flex items-center gap-1"
                        >
                          {getStatusIcon(lora.status)}
                          {lora.status}
                        </Badge>
                      </div>
                      {lora.trigger_phrase && (
                        <p className="text-xs text-muted-foreground">
                          Trigger:{" "}
                          <code className="rounded bg-muted px-1">
                            {lora.trigger_phrase}
                          </code>
                        </p>
                      )}
                      {lora.status === "training" && (
                        <p className="text-xs font-medium text-warning">
                          Training in progress... This may take 10-20 minutes
                        </p>
                      )}
                      {lora.error_message && (
                        <p className="text-xs text-destructive">
                          {lora.error_message}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {lora.status === "completed"
                          ? "Completed"
                          : "Created"}
                        : {new Date(lora.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {lora.status === "completed" && (
                        <Button
                          size="sm"
                          variant={
                            selectedLoraId === lora.id ? "default" : "outline"
                          }
                          onClick={() =>
                            onSelectLora({
                              id: lora.id,
                              name: lora.name,
                              loraUrl: lora.lora_url,
                              triggerPhrase: lora.trigger_phrase,
                              thumbnailUrl: lora.thumbnail_url,
                            })
                          }
                        >
                          {selectedLoraId === lora.id ? "Selected" : "Use"}
                        </Button>
                      )}
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${lora.name}`}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        </AlertDialogTrigger>
                        <V2AlertDialogContentThemed>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Delete clone?</AlertDialogTitle>
                            <AlertDialogDescription>
                              This will permanently delete "{lora.name}". This
                              action cannot be undone.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => deleteLora(lora.id)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              Delete
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </V2AlertDialogContentThemed>
                      </AlertDialog>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * AlertDialogContent re-themed for the portaled v2 shell (portals render
 * outside the .v2-theme wrapper, so re-apply the theme class + zoom).
 */
function V2AlertDialogContentThemed({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isDark, scale } = useV2Shell();
  return (
    <AlertDialogContent
      className={cn("v2-theme", isDark && "dark")}
      style={{ zoom: scale }}
    >
      {children}
    </AlertDialogContent>
  );
}
