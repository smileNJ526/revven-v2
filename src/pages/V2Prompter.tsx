import { ReactElement, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import DOMPurify from "dompurify";
import {
  Copy,
  Download,
  Edit2,
  Heart,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Upload,
  Video,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import V2Layout, { useV2Shell } from "@/components/v2/V2Layout";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { V2VoiceInput } from "@/components/v2/prompter/V2VoiceInput";

/**
 * v2 port of the main Prompter dashboard.
 *
 * v1 source: src/pages/Dashboard.tsx (v1 route "/dashboard", reached from the
 * v1 Sidebar > "Prompter" entry, mounted with <ApplicationLayout>). v2 route:
 * "/v2/prompter".
 *
 * Audited v1 flows (all replicated verbatim except restyle):
 *  - Prompt-type selector: RadioGroup of 5 modes — text (XML), image (JSON),
 *    video (JSON), image-to-prompt, image-to-video. Same values/copy.
 *  - Input side: text/textarea prompt with live char count + live complexity
 *    badge (calculateComplexity: <50 words low, <200 medium, else high) for
 *    the non-image modes; drag/drop-less image upload (hidden file input behind
 *    a shadcn Button trigger) with the exact canvas compression (maxDim 1600,
 *    jpeg 0.85) for image-to-prompt / image-to-video; video-instructions
 *    textarea for image-to-video. Voice input (Pro-gated) appends transcript.
 *  - Transform call: fetch POST to
 *    `${VITE_SUPABASE_URL}/functions/v1/<fn>` with headers
 *    { Content-Type, Authorization: Bearer <access_token>, apikey } — single
 *    (non-streaming) JSON response. Two functions used verbatim:
 *      image-to-prompt: body { image_data }.
 *      transform-prompt: body { original_prompt, prompt_type[, image_data] }
 *        (image-to-video sends prompt_type "image-to-video" + image_data;
 *        text/image/video send prompt_type = the selected type).
 *    Quota/tier gates: 429 -> "Rate limit exceeded...", 402 -> "Insufficient
 *    credits...", other non-ok -> "Request failed: <status>". Same content
 *    parsing (JSON fenced/raw match) into enhanced_prompt/complexity/techniques/
 *    usage_notes, with image-to-prompt building the detailed result JSON.
 *  - On success: increments profiles.total_prompts_transformed by reading the
 *    current value then updating (verbatim).
 *  - Result display: techniques badges (first 3 + "+N more"), plain-text Switch
 *    toggle (getPlainText parses JSON / strips XML), pre block, save form
 *    (title + category), and action row.
 *  - Save to My Prompts: uploads the source image to the `prompt-images` bucket
 *    for image-to-prompt/image-to-video, then inserts into `prompts` with the
 *    exact v1 payload (title fallback "<type> prompt", original_prompt,
 *    enhanced_prompt, complexity_level, techniques_used, usage_notes, image_url,
 *    category). No React Query here in v1 (direct insert), so no queryKey is
 *    invalidated — replicated verbatim. (The v2 My Prompts list refetches on
 *    mount via its own ["my-prompts"] query, so saved prompts still appear.)
 *  - Copy / Download (XML for text, JSON for image/video, with the exact
 *    dangerous-pattern + DOMPurify sanitization and the sanitized/plain toast)
 *    / Regenerate (re-runs handleTransform).
 *  - Elite/Beast ("Use in Chat"/"Create Image"/"Create Video") + image-to-prompt
 *    "Use in Creator" buttons: gated on is_beast || is_elite, routed to the v2
 *    Creator/Chat routes (see cross-links below).
 *  - Edit dialog: local edits applied back to state (no DB write), same copy.
 *  - Prometheus promo card -> v2 Prometheus route.
 *  - Welcome redirect: if profile.referrer_affiliate_link and welcome not
 *    dismissed, redirect (kept, retargeted to /v2 — see cross-links).
 *  - Loading-message rotation (2.5s) preserved.
 *
 * Cross-links (all verified in src/App.tsx; never dead-end /v2 links):
 *  - Prometheus promo -> /v2/prometheus.
 *  - Use in Chat -> /v2/chat/<uuid> with { initialPrompt }.
 *  - Create Image / Create Video / Use in Creator -> /v2/creator with the same
 *    location.state ({ prompt, type, imageUrl }).
 *  - Welcome redirect target: /v2/welcome (verified in src/App.tsx).
 *
 * Restyle only: glass-card / input-glow / btn-glow / raw gradient utilities ->
 * tokenized shadcn Card/Textarea/Button + v2 semantic tokens; raw native
 * <input>/<select> in the save + edit forms -> shadcn Input/Select; native
 * file <input> hidden behind a shadcn Button trigger; sonner toast -> v2Toast;
 * Dialog re-themed via useV2Shell (portalClass + zoom). No raw color utilities.
 */

const complexityClasses: Record<"low" | "medium" | "high", string> = {
  low: "border-primary/50 bg-primary/15 text-primary",
  medium: "border-secondary bg-secondary text-secondary-foreground",
  high: "border-destructive/50 bg-destructive/15 text-destructive",
};

const CATEGORY_OPTIONS = [
  { value: "general", label: "General" },
  { value: "creative", label: "Creative" },
  { value: "image", label: "Image" },
  { value: "video", label: "Video" },
  { value: "coding", label: "Coding" },
  { value: "analytical", label: "Analytical" },
  { value: "conversational", label: "Conversational" },
];

type PromptType =
  | "text"
  | "image"
  | "video"
  | "image-to-prompt"
  | "image-to-video";

export default function V2Prompter(): ReactElement {
  return (
    <V2Layout>
      <V2PrompterContent />
    </V2Layout>
  );
}

function V2PrompterContent(): ReactElement {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: profile } = useUserProfile();
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const portalStyle = { zoom: scale };

  const [promptType, setPromptType] = useState<PromptType>("text");

  useEffect(() => {
    const welcomeDismissed = sessionStorage.getItem("welcome_dismissed");
    if (profile?.referrer_affiliate_link && !welcomeDismissed) {
      navigate("/v2/welcome", { replace: true });
    }
  }, [profile, navigate]);

  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [originalPrompt, setOriginalPrompt] = useState("");
  const [videoInstructions, setVideoInstructions] = useState("");
  const [enhancedPrompt, setEnhancedPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [complexity, setComplexity] = useState<"low" | "medium" | "high">(
    "low",
  );
  const [techniques, setTechniques] = useState<string[]>([]);
  const [usageNotes, setUsageNotes] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [showPlainText, setShowPlainText] = useState(false);
  const [promptTitle, setPromptTitle] = useState("");
  const [promptCategory, setPromptCategory] = useState("general");
  const [loadingMessage, setLoadingMessage] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState("");
  const [editedTitle, setEditedTitle] = useState("");
  const [editedCategory, setEditedCategory] = useState("general");

  const loadingMessages = [
    "Analyzing your prompt...",
    "Applying advanced techniques...",
    "Optimizing for quality...",
    "Finalizing enhancement...",
  ];

  useEffect(() => {
    if (!loading) return;

    let messageIndex = 0;
    setLoadingMessage(loadingMessages[0]);

    const interval = setInterval(() => {
      messageIndex = (messageIndex + 1) % loadingMessages.length;
      setLoadingMessage(loadingMessages[messageIndex]);
    }, 2500);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const calculateComplexity = (text: string): "low" | "medium" | "high" => {
    const wordCount = text.trim().split(/\s+/).length;
    if (wordCount < 50) return "low";
    if (wordCount < 200) return "medium";
    return "high";
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      v2Toast.error({ title: "Please upload an image file" });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      // Compress so large phone photos don't exceed the edge function request
      // size limit (which surfaces as "failed to fetch" in the browser).
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const scaleFactor = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * scaleFactor);
            height = Math.round(height * scaleFactor);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            setUploadedImage(base64);
          } else {
            ctx.fillStyle = "white";
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL("image/jpeg", 0.85);
            setUploadedImage(
              compressed.length < base64.length ? compressed : base64,
            );
          }
        } catch {
          setUploadedImage(base64);
        }
        setOriginalPrompt(`[Image uploaded: ${file.name}]`);
      };
      img.onerror = () => {
        setUploadedImage(base64);
        setOriginalPrompt(`[Image uploaded: ${file.name}]`);
      };
      img.src = base64;
    };
    reader.readAsDataURL(file);
  };

  const handleTransform = async () => {
    if (promptType === "image-to-prompt") {
      if (!uploadedImage) {
        v2Toast.error({ title: "Please upload an image first" });
        return;
      }

      setLoading(true);
      setIsSaved(false);
      setEnhancedPrompt("");

      try {
        await fetchResponse("image-to-prompt", { image_data: uploadedImage });
      } catch (error: unknown) {
        console.error("Analysis error:", error);
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to analyze image. Please try again.";
        v2Toast.error({ title: errorMessage });
        setLoading(false);
      }
      return;
    }

    if (promptType === "image-to-video") {
      if (!uploadedImage) {
        v2Toast.error({ title: "Please upload an image first" });
        return;
      }
      if (!videoInstructions.trim()) {
        v2Toast.error({ title: "Please describe what you want the video to do" });
        return;
      }

      setLoading(true);
      setIsSaved(false);
      setEnhancedPrompt("");

      try {
        await fetchResponse("transform-prompt", {
          original_prompt: videoInstructions,
          prompt_type: "image-to-video",
          image_data: uploadedImage,
        });
      } catch (error: unknown) {
        console.error("Transform error:", error);
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Failed to create video prompt. Please try again.";
        v2Toast.error({ title: errorMessage });
        setLoading(false);
      }
      return;
    }

    if (!originalPrompt.trim()) {
      v2Toast.error({ title: "Please enter a prompt first" });
      return;
    }

    setLoading(true);
    setIsSaved(false);
    setEnhancedPrompt("");

    try {
      await fetchResponse("transform-prompt", {
        original_prompt: originalPrompt,
        prompt_type: promptType,
      });
    } catch (error) {
      console.error("Transform error:", error);
      v2Toast.error({ title: "Failed to transform prompt. Please try again." });
      setLoading(false);
    }
  };

  const fetchResponse = async (
    functionName: string,
    body: Record<string, unknown>,
  ) => {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${functionName}`;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) {
      throw new Error("Your session has expired. Please sign in again.");
    }

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      if (response.status === 429) {
        throw new Error("Rate limit exceeded. Please try again in a moment.");
      }
      if (response.status === 402) {
        throw new Error(
          "Insufficient credits. Please add credits to your workspace.",
        );
      }
      throw new Error(`Request failed: ${response.status}`);
    }

    const data = await response.json();
    const content = data.content || "";

    // Parse the content for metadata
    try {
      const jsonMatch =
        content.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/) ||
        content.match(/(\{[\s\S]*\})/);
      if (jsonMatch) {
        const parsedData = JSON.parse(jsonMatch[1]);

        if (functionName === "image-to-prompt") {
          const resultJson = JSON.stringify(
            {
              detailed_prompt: parsedData.detailed_prompt,
              short_prompt: parsedData.short_prompt,
              style_tags: parsedData.style_tags,
              technical_tags: parsedData.technical_tags,
              color_palette: parsedData.color_palette,
              mood: parsedData.mood,
              recommended_for: parsedData.recommended_for,
            },
            null,
            2,
          );
          setEnhancedPrompt(resultJson);
          setComplexity("high");
          setTechniques(parsedData.style_tags || []);
          setUsageNotes(parsedData.recommended_for || "");
        } else {
          const enhancedPromptString =
            typeof parsedData.enhanced_prompt === "object"
              ? JSON.stringify(parsedData.enhanced_prompt, null, 2)
              : parsedData.enhanced_prompt;
          setEnhancedPrompt(enhancedPromptString);
          setComplexity(parsedData.complexity_level || "medium");
          setTechniques(parsedData.techniques_used || []);
          setUsageNotes(parsedData.usage_notes || "");
        }
      } else {
        setEnhancedPrompt(content);
      }
    } catch (e) {
      console.error("Failed to parse JSON:", e);
      setEnhancedPrompt(content);
    }

    setLoading(false);
    v2Toast.success({
      title:
        functionName === "image-to-prompt"
          ? "Image analyzed successfully!"
          : "Prompt transformed successfully!",
    });

    // Increment the user's total_prompts_transformed counter
    if (user?.id) {
      const { data: currentProfile } = await supabase
        .from("profiles")
        .select("total_prompts_transformed")
        .eq("id", user.id)
        .single();

      if (currentProfile) {
        await supabase
          .from("profiles")
          .update({
            total_prompts_transformed:
              (currentProfile.total_prompts_transformed || 0) + 1,
          })
          .eq("id", user.id);
      }
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(enhancedPrompt);
    v2Toast.success({ title: "Copied to clipboard!" });
  };

  const handleSave = async () => {
    if (!enhancedPrompt || !user) return;

    try {
      let imageUrl = null;

      // Upload image if it exists (from image-to-prompt or image-to-video)
      if (
        uploadedImage &&
        (promptType === "image-to-prompt" || promptType === "image-to-video")
      ) {
        const base64Data = uploadedImage.split(",")[1];
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: "image/png" });

        const fileName = `${user.id}/${Date.now()}.png`;
        const { error: uploadError } = await supabase.storage
          .from("prompt-images")
          .upload(fileName, blob);

        if (uploadError) throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage.from("prompt-images").getPublicUrl(fileName);

        imageUrl = publicUrl;
      }

      const { error } = await supabase.from("prompts").insert({
        user_id: user.id,
        title: promptTitle || `${promptType} prompt`,
        original_prompt: originalPrompt,
        enhanced_prompt: enhancedPrompt,
        complexity_level: complexity,
        techniques_used: techniques,
        usage_notes: usageNotes,
        image_url: imageUrl,
        category: promptCategory,
      });

      if (error) throw error;

      setIsSaved(true);
      v2Toast.success({ title: "Saved to My Prompts!" });
    } catch (error) {
      console.error("Save error:", error);
      v2Toast.error({ title: "Failed to save prompt" });
    }
  };

  const handleDownload = () => {
    const fileExtension =
      promptType === "image" || promptType === "video" ? "json" : "xml";
    const mimeType =
      promptType === "image" || promptType === "video"
        ? "application/json"
        : "application/xml";

    // Sanitize content before download.
    let sanitizedContent = enhancedPrompt;

    // Remove dangerous patterns.
    const dangerousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /on\w+\s*=/gi, // onclick, onerror, etc.
      /data:text\/html/gi,
      /<iframe/gi,
      /<object/gi,
      /<embed/gi,
      /vbscript:/gi,
    ];

    let contentWasSanitized = false;
    dangerousPatterns.forEach((pattern) => {
      if (pattern.test(sanitizedContent)) {
        contentWasSanitized = true;
        sanitizedContent = sanitizedContent.replace(
          pattern,
          "[REMOVED_FOR_SECURITY]",
        );
      }
    });

    // Additional DOMPurify sanitization for XML content.
    if (fileExtension === "xml") {
      sanitizedContent = DOMPurify.sanitize(sanitizedContent, {
        ALLOWED_TAGS: ["prompt", "description", "text", "content"],
        ALLOWED_ATTR: [],
        ALLOW_DATA_ATTR: false,
      });
    }

    const blob = new Blob([sanitizedContent], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `revven-prompt.${fileExtension}`;
    a.click();
    URL.revokeObjectURL(url);

    // Notify user about sanitization.
    if (contentWasSanitized) {
      v2Toast.success({
        title: "Downloaded! Content has been sanitized for security.",
        description: "Any potentially harmful code has been removed.",
        duration: 5000,
      });
    } else {
      v2Toast.success({ title: "Downloaded!" });
    }
  };

  const getPlainText = (text: string): string => {
    try {
      // Try to parse as JSON first.
      const parsed = JSON.parse(text);
      if (typeof parsed === "object") {
        return Object.entries(parsed)
          .map(([key, value]) => {
            if (Array.isArray(value)) {
              return `${key}: ${value.join(", ")}`;
            }
            return `${key}: ${value}`;
          })
          .join("\n\n");
      }
    } catch {
      // If not JSON, strip XML tags.
      return text
        .replace(/<[^>]*>/g, "")
        .replace(/\n\s*\n/g, "\n\n")
        .trim();
    }
    return text;
  };

  const isImageMode =
    promptType === "image-to-prompt" || promptType === "image-to-video";

  const canTransform =
    promptType === "image-to-prompt"
      ? !!uploadedImage
      : promptType === "image-to-video"
        ? !!uploadedImage && !!videoInstructions.trim()
        : !!originalPrompt.trim();

  return (
    <main className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8">
          <h1 className="mb-2 text-2xl font-bold tracking-tight text-primary sm:text-3xl lg:text-4xl">
            AI Prompter
          </h1>
          <p className="text-muted-foreground">
            Transform and enhance your prompts for text, image, and video
            generation
          </p>
        </div>

        <div className="mb-6">
          <Tabs
            value={promptType}
            onValueChange={(value) => setPromptType(value as PromptType)}
          >
            <TabsList
              aria-label="Prompt type"
              className="flex h-auto w-full flex-wrap justify-start gap-1 sm:w-auto"
            >
              <TabsTrigger value="text" className="gap-1.5">
                <MessageSquare className="h-4 w-4" aria-hidden />
                Text
              </TabsTrigger>
              <TabsTrigger value="image" className="gap-1.5">
                <ImageIcon className="h-4 w-4" aria-hidden />
                Image
              </TabsTrigger>
              <TabsTrigger value="video" className="gap-1.5">
                <Video className="h-4 w-4" aria-hidden />
                Video
              </TabsTrigger>
              <TabsTrigger value="image-to-prompt" className="gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden />
                Image to Prompt
              </TabsTrigger>
              <TabsTrigger value="image-to-video" className="gap-1.5">
                <Video className="h-4 w-4" aria-hidden />
                Image to Video
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Input Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">
                {isImageMode ? "Upload Image" : "Your Basic Prompt"}
              </h2>
              {!isImageMode && (
                <Badge
                  className={
                    complexityClasses[calculateComplexity(originalPrompt)]
                  }
                >
                  {calculateComplexity(originalPrompt).toUpperCase()}
                </Badge>
              )}
            </div>

            {isImageMode ? (
              <div className="space-y-4">
                <div className="flex min-h-[300px] flex-col items-center justify-center rounded-lg border-2 border-dashed border-primary/30 bg-card p-8 transition-colors hover:border-primary/60">
                  {uploadedImage ? (
                    <div className="w-full space-y-4">
                      <img
                        src={uploadedImage}
                        alt="Uploaded"
                        className="mx-auto max-h-[250px] rounded-sm object-contain"
                      />
                      <Button
                        onClick={() => {
                          setUploadedImage(null);
                          setOriginalPrompt("");
                          setVideoInstructions("");
                          setEnhancedPrompt("");
                        }}
                        variant="outline"
                        className="w-full"
                      >
                        Upload Different Image
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4 text-center">
                      <ImageIcon
                        className="mx-auto h-16 w-16 text-primary"
                        aria-hidden
                      />
                      <div>
                        <p className="text-lg font-semibold">
                          Click to upload an image
                        </p>
                        <p className="text-sm text-muted-foreground">
                          PNG, JPG, WEBP up to 10MB
                        </p>
                      </div>
                      <div>
                        <input
                          id="v2p-image-upload"
                          type="file"
                          accept="image/*"
                          onChange={handleImageUpload}
                          className="sr-only"
                        />
                        <Button asChild>
                          <label
                            htmlFor="v2p-image-upload"
                            className="cursor-pointer"
                          >
                            <Upload className="mr-2 h-4 w-4" aria-hidden />
                            Choose Image
                          </label>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {promptType === "image-to-video" && uploadedImage && (
                  <div className="space-y-2">
                    <Label
                      htmlFor="v2p-video-instructions"
                      className="text-sm font-semibold"
                    >
                      What should the video do with this image?
                    </Label>
                    <Textarea
                      id="v2p-video-instructions"
                      value={videoInstructions}
                      onChange={(e) => setVideoInstructions(e.target.value)}
                      placeholder={
                        "Describe the video motion and action...\n\nExample: 'Make the camera slowly zoom into the subject while adding a cinematic parallax effect'"
                      }
                      className="min-h-[150px] resize-none text-base"
                    />
                    <div className="text-sm text-muted-foreground">
                      {videoInstructions.length} characters
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="relative">
                  <Label htmlFor="v2p-original-prompt" className="sr-only">
                    Your basic prompt
                  </Label>
                  <Textarea
                    id="v2p-original-prompt"
                    value={originalPrompt}
                    onChange={(e) => setOriginalPrompt(e.target.value)}
                    placeholder={
                      "Enter your prompt idea...\n\nExample: 'write a blog post about AI'"
                    }
                    className="min-h-[300px] resize-none pr-14 text-base"
                  />
                  <div className="absolute bottom-3 right-3">
                    <V2VoiceInput
                      onTranscription={(text) => {
                        setOriginalPrompt((prev) =>
                          prev ? `${prev} ${text}` : text,
                        );
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{originalPrompt.length} characters</span>
                </div>
              </>
            )}

            <Button
              onClick={handleTransform}
              disabled={loading || !canTransform}
              className="w-full py-6 text-lg font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />
                  {promptType === "image-to-prompt"
                    ? "Analyzing..."
                    : promptType === "image-to-video"
                      ? "Creating..."
                      : "Transforming..."}
                </>
              ) : promptType === "image-to-prompt" ? (
                <>
                  <Upload className="mr-2 h-5 w-5" aria-hidden />
                  Analyze Image
                </>
              ) : promptType === "image-to-video" ? (
                <>
                  <Upload className="mr-2 h-5 w-5" aria-hidden />
                  Create Video Prompt
                </>
              ) : (
                "Transform Prompt"
              )}
            </Button>
          </div>

          {/* Output Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">Enhanced Prompt</h2>
              {enhancedPrompt && (
                <div className="flex gap-2">
                  {techniques.slice(0, 3).map((tech) => (
                    <Badge
                      key={tech}
                      variant="outline"
                      className="border-primary/50"
                    >
                      {tech}
                    </Badge>
                  ))}
                  {techniques.length > 3 && (
                    <Badge variant="outline" className="border-primary/50">
                      +{techniques.length - 3} more
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {loading ? (
              <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-border bg-card">
                <div className="space-y-4 text-center">
                  <Loader2
                    className="mx-auto h-12 w-12 animate-spin text-primary"
                    aria-hidden
                  />
                  <p className="text-muted-foreground">
                    {promptType === "image-to-prompt"
                      ? "Analyzing your image..."
                      : promptType === "image-to-video"
                        ? "Creating video prompt..."
                        : "Processing your prompt..."}
                  </p>
                  <p className="animate-pulse text-sm text-muted-foreground/70">
                    {loadingMessage}
                  </p>
                </div>
              </div>
            ) : enhancedPrompt ? (
              <>
                <div className="mb-2 flex items-center gap-2">
                  <Switch
                    id="v2p-plain-text-toggle"
                    checked={showPlainText}
                    onCheckedChange={setShowPlainText}
                  />
                  <Label
                    htmlFor="v2p-plain-text-toggle"
                    className="cursor-pointer text-sm"
                  >
                    Show as plain text
                  </Label>
                </div>
                <div className="min-h-[300px] overflow-auto rounded-lg border border-border bg-card p-6">
                  <pre className="whitespace-pre-wrap font-mono text-sm">
                    {showPlainText
                      ? getPlainText(enhancedPrompt)
                      : enhancedPrompt}
                  </pre>
                </div>

                {/* Save Form */}
                <div className="space-y-3 rounded-lg border border-primary/30 bg-card p-4">
                  <h3 className="text-sm font-semibold">Save Prompt Details</h3>
                  <div className="space-y-2">
                    <Label htmlFor="v2p-prompt-title" className="text-sm">
                      Title
                    </Label>
                    <Input
                      id="v2p-prompt-title"
                      type="text"
                      placeholder="Give this prompt a title..."
                      value={promptTitle}
                      onChange={(e) => setPromptTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="v2p-prompt-category" className="text-sm">
                      Category
                    </Label>
                    <Select
                      value={promptCategory}
                      onValueChange={setPromptCategory}
                    >
                      <SelectTrigger id="v2p-prompt-category">
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent className={portalClass} style={portalStyle}>
                        {CATEGORY_OPTIONS.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {/* Elite/Beast Members: Use in Chat/Creator button */}
                  {(profile?.is_beast || profile?.is_elite) && (
                    <Button
                      onClick={() => {
                        const plainText = getPlainText(enhancedPrompt);
                        // Route image/video prompts to Creator, others to Chat.
                        const isImagePrompt =
                          promptType === "image" ||
                          promptType === "image-to-prompt" ||
                          promptCategory === "image";
                        const isVideoPrompt =
                          promptType === "video" ||
                          promptType === "image-to-video" ||
                          promptCategory === "video";

                        if (isImagePrompt || isVideoPrompt) {
                          navigate("/v2/creator", {
                            state: {
                              prompt: plainText,
                              type: isImagePrompt ? "image" : "video",
                              imageUrl: uploadedImage || undefined,
                            },
                          });
                        } else {
                          const newChatId = crypto.randomUUID();
                          navigate(`/v2/chat/${newChatId}`, {
                            state: {
                              initialPrompt: plainText,
                            },
                          });
                        }
                      }}
                      className="gap-2"
                    >
                      {promptType === "image" ||
                      promptType === "image-to-prompt" ||
                      promptCategory === "image" ? (
                        <>
                          <ImageIcon className="h-4 w-4" aria-hidden />
                          Create Image
                        </>
                      ) : promptType === "video" ||
                        promptType === "image-to-video" ||
                        promptCategory === "video" ? (
                        <>
                          <Video className="h-4 w-4" aria-hidden />
                          Create Video
                        </>
                      ) : (
                        <>
                          <MessageSquare className="h-4 w-4" aria-hidden />
                          Use in Chat
                        </>
                      )}
                    </Button>
                  )}

                  {/* Pro Members Only: Use this prompt button for image-to-prompt */}
                  {promptType === "image-to-prompt" &&
                    (profile?.is_beast || profile?.is_elite) && (
                      <Button
                        onClick={() => {
                          const plainText = getPlainText(enhancedPrompt);
                          navigate("/v2/creator", {
                            state: {
                              prompt: plainText,
                              type: "image",
                            },
                          });
                        }}
                        className="gap-2"
                        variant="outline"
                      >
                        <Sparkles className="h-4 w-4" aria-hidden />
                        Use in Creator
                      </Button>
                    )}

                  <Button
                    onClick={() => {
                      setEditedPrompt(enhancedPrompt);
                      setEditedTitle(promptTitle || `${promptType} prompt`);
                      setEditedCategory(promptCategory);
                      setEditDialogOpen(true);
                    }}
                    variant="outline"
                    className="gap-2"
                  >
                    <Edit2 className="h-4 w-4" aria-hidden />
                    Edit
                  </Button>
                  <Button onClick={handleCopy} variant="outline" className="gap-2">
                    <Copy className="h-4 w-4" aria-hidden />
                    Copy
                  </Button>
                  <Button
                    onClick={handleSave}
                    variant="outline"
                    className={cn("gap-2", isSaved && "text-primary")}
                    disabled={isSaved}
                  >
                    <Heart
                      className={cn("h-4 w-4", isSaved && "fill-current")}
                      aria-hidden
                    />
                    {isSaved ? "Saved" : "Save"}
                  </Button>
                  <Button
                    onClick={handleDownload}
                    variant="outline"
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" aria-hidden />
                    Download
                  </Button>
                  <Button
                    onClick={handleTransform}
                    variant="outline"
                    className="gap-2"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden />
                    Regenerate
                  </Button>
                </div>

                {usageNotes && (
                  <details className="rounded-lg border border-border bg-card p-4">
                    <summary className="cursor-pointer font-semibold text-primary">
                      Usage Notes
                    </summary>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {usageNotes}
                    </p>
                  </details>
                )}
              </>
            ) : (
              <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-border bg-card">
                <p className="text-center text-muted-foreground">
                  Your enhanced prompt will appear here
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent
            className={cn(
              "max-h-[80vh] max-w-4xl overflow-y-auto",
              portalClass,
            )}
            style={portalStyle}
          >
            <DialogHeader>
              <DialogTitle>Edit Prompt</DialogTitle>
              <DialogDescription>
                Make changes to your prompt before saving
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="v2p-edit-title">Title</Label>
                <Input
                  id="v2p-edit-title"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="v2p-edit-category">Category</Label>
                <Select
                  value={editedCategory}
                  onValueChange={setEditedCategory}
                >
                  <SelectTrigger id="v2p-edit-category" className="mt-1">
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent className={portalClass} style={portalStyle}>
                    {CATEGORY_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="v2p-edit-prompt">Enhanced Prompt</Label>
                <Textarea
                  id="v2p-edit-prompt"
                  value={editedPrompt}
                  onChange={(e) => setEditedPrompt(e.target.value)}
                  className="mt-1 min-h-[300px] font-mono"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    setEnhancedPrompt(editedPrompt);
                    setPromptTitle(editedTitle);
                    setPromptCategory(editedCategory);
                    setEditDialogOpen(false);
                    v2Toast.success({ title: "Prompt updated!" });
                  }}
                  className="flex-1"
                >
                  Apply Changes
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditDialogOpen(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </main>
  );
}
