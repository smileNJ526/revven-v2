import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { VoiceInput } from "@/components/VoiceInput";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import {
  ArrowRight,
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
import { ReactElement, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import DOMPurify from "dompurify";

export default function Dashboard(): ReactElement {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [promptType, setPromptType] = useState<
    "text" | "image" | "video" | "image-to-prompt" | "image-to-video"
  >("text");
  const { data: profile } = useUserProfile();

  useEffect(() => {
    const welcomeDismissed = sessionStorage.getItem("welcome_dismissed");
    if (profile?.referrer_affiliate_link && !welcomeDismissed) {
      navigate("/welcome", { replace: true });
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
      toast.error("Please upload an image file");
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
            const scale = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * scale);
            height = Math.round(height * scale);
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
            setUploadedImage(compressed.length < base64.length ? compressed : base64);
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
        toast.error("Please upload an image first");
        return;
      }

      setLoading(true);
      setIsSaved(false);
      setEnhancedPrompt("");

      try {
        await fetchResponse("image-to-prompt", { image_data: uploadedImage });
      } catch (error: any) {
        console.error("Analysis error:", error);
        const errorMessage =
          error?.message || "Failed to analyze image. Please try again.";
        toast.error(errorMessage);
        setLoading(false);
      }
      return;
    }

    if (promptType === "image-to-video") {
      if (!uploadedImage) {
        toast.error("Please upload an image first");
        return;
      }
      if (!videoInstructions.trim()) {
        toast.error("Please describe what you want the video to do");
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
      } catch (error: any) {
        console.error("Transform error:", error);
        const errorMessage =
          error?.message || "Failed to create video prompt. Please try again.";
        toast.error(errorMessage);
        setLoading(false);
      }
      return;
    }

    if (!originalPrompt.trim()) {
      toast.error("Please enter a prompt first");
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
      toast.error("Failed to transform prompt. Please try again.");
      setLoading(false);
    }
  };

  const fetchResponse = async (functionName: string, body: any) => {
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
      let backendMessage = "";
      try {
        const errBody = await response.json();
        backendMessage = errBody?.error || "";
      } catch {}
      throw new Error(backendMessage || `Request failed: ${response.status}`);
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
    toast.success(
      functionName === "image-to-prompt"
        ? "Image analyzed successfully!"
        : "Prompt transformed successfully!",
    );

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
    toast.success("Copied to clipboard!");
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
      toast.success("Saved to My Prompts!");
    } catch (error) {
      console.error("Save error:", error);
      toast.error("Failed to save prompt");
    }
  };

  const handleDownload = () => {
    const fileExtension =
      promptType === "image" || promptType === "video" ? "json" : "xml";
    const mimeType =
      promptType === "image" || promptType === "video"
        ? "application/json"
        : "application/xml";

    // ✅ SECURITY FIX: Sanitize content before download
    let sanitizedContent = enhancedPrompt;

    // Remove dangerous patterns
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

    // Additional DOMPurify sanitization for XML content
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

    // Notify user about sanitization
    if (contentWasSanitized) {
      toast.success("Downloaded! Content has been sanitized for security.", {
        description: "Any potentially harmful code has been removed.",
        duration: 5000,
      });
    } else {
      toast.success("Downloaded!");
    }
  };

  const complexityColors = {
    low: "bg-accent/20 text-accent border-accent/50",
    medium: "bg-yellow-500/20 text-yellow-500 border-yellow-500/50",
    high: "bg-destructive/20 text-destructive border-destructive/50",
  };

  const getPlainText = (text: string): string => {
    try {
      // Try to parse as JSON first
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
      // If not JSON, strip XML tags
      return text
        .replace(/<[^>]*>/g, "")
        .replace(/\n\s*\n/g, "\n\n")
        .trim();
    }
    return text;
  };

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            AI Prompter
          </h1>
          <p className="text-muted-foreground">
            Transform and enhance your prompts for text, image, and video
            generation
          </p>
        </div>

        <Card className="mb-6 border-2 border-primary/20 bg-gradient-to-r from-primary/5 to-secondary/5 hover:border-primary/40 transition-all duration-300">
          <CardHeader>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex-1 min-w-[250px]">
                <CardTitle className="flex items-center gap-2 text-xl">
                  <span className="text-2xl">🔥</span>
                  Prometheus Legacy is Back!
                </CardTitle>
                <CardDescription className="mt-2">
                  Due to popular demand, we've brought back the classic
                  Prometheus prompt generator. While longer prompts can
                  sometimes reduce accuracy, many users still love this powerful
                  version.
                </CardDescription>
              </div>
              <Button
                onClick={() => navigate("/prometheus")}
                className="shrink-0"
              >
                Try Prometheus Legacy <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
        </Card>

        <div className="mb-6">
          <h3 className="text-lg font-semibold mb-4">Prompt Type</h3>
          <RadioGroup
            value={promptType}
            onValueChange={(
              value:
                | "text"
                | "image"
                | "video"
                | "image-to-prompt"
                | "image-to-video",
            ) => setPromptType(value)}
          >
            <div className="flex items-center space-x-6 flex-wrap gap-4">
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="text" id="text" />
                <Label htmlFor="text" className="cursor-pointer">
                  Text Prompts (XML)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="image" id="image" />
                <Label htmlFor="image" className="cursor-pointer">
                  Image Prompts (JSON)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="video" id="video" />
                <Label htmlFor="video" className="cursor-pointer">
                  Video Prompts (JSON)
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="image-to-prompt" id="image-to-prompt" />
                <Label htmlFor="image-to-prompt" className="cursor-pointer">
                  Image to Prompt
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="image-to-video" id="image-to-video" />
                <Label htmlFor="image-to-video" className="cursor-pointer">
                  Image to Video
                </Label>
              </div>
            </div>
          </RadioGroup>
        </div>

        <div className="grid gap-8 lg:grid-cols-2">
          {/* Input Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">
                {promptType === "image-to-prompt" ||
                promptType === "image-to-video"
                  ? "Upload Image"
                  : "Your Basic Prompt"}
              </h2>
              {promptType !== "image-to-prompt" &&
                promptType !== "image-to-video" && (
                  <Badge
                    className={
                      complexityColors[calculateComplexity(originalPrompt)]
                    }
                  >
                    {calculateComplexity(originalPrompt).toUpperCase()}
                  </Badge>
                )}
            </div>

            {promptType === "image-to-prompt" ||
            promptType === "image-to-video" ? (
              <div className="space-y-4">
                <div className="glass-card min-h-[300px] flex flex-col items-center justify-center p-8 border-2 border-dashed border-primary/30 hover:border-primary/60 transition-colors">
                  {uploadedImage ? (
                    <div className="space-y-4 w-full">
                      <img
                        src={uploadedImage}
                        alt="Uploaded"
                        className="max-h-[250px] mx-auto rounded-sm object-contain"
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
                    <label className="cursor-pointer text-center space-y-4">
                      <ImageIcon className="h-16 w-16 mx-auto text-primary" />
                      <div>
                        <p className="text-lg font-semibold">
                          Click to upload an image
                        </p>
                        <p className="text-sm text-muted-foreground">
                          PNG, JPG, WEBP up to 10MB
                        </p>
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {promptType === "image-to-video" && uploadedImage && (
                  <div className="space-y-2">
                    <Label
                      htmlFor="video-instructions"
                      className="text-sm font-semibold"
                    >
                      What should the video do with this image?
                    </Label>
                    <Textarea
                      id="video-instructions"
                      value={videoInstructions}
                      onChange={(e) => setVideoInstructions(e.target.value)}
                      placeholder="Describe the video motion and action...&#10;&#10;Example: 'Make the camera slowly zoom into the subject while adding a cinematic parallax effect'"
                      className="input-glow min-h-[150px] resize-none text-base"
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
                  <Textarea
                    value={originalPrompt}
                    onChange={(e) => setOriginalPrompt(e.target.value)}
                    placeholder="Enter your prompt idea...&#10;&#10;Example: 'write a blog post about AI'"
                    className="input-glow min-h-[300px] resize-none text-base pr-14"
                  />
                  <div className="absolute bottom-3 right-3">
                    <VoiceInput
                      onTranscription={(text) => {
                        setOriginalPrompt((prev) =>
                          prev ? `${prev} ${text}` : text,
                        );
                      }}
                    />
                  </div>
                </div>

                <div className="flex justify-between items-center text-sm text-muted-foreground">
                  <span>{originalPrompt.length} characters</span>
                </div>
              </>
            )}

            <Button
              onClick={handleTransform}
              disabled={
                loading ||
                (promptType === "image-to-prompt"
                  ? !uploadedImage
                  : promptType === "image-to-video"
                    ? !uploadedImage || !videoInstructions.trim()
                    : !originalPrompt.trim())
              }
              className="w-full btn-glow py-6 text-lg font-semibold"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  {promptType === "image-to-prompt"
                    ? "Analyzing..."
                    : promptType === "image-to-video"
                      ? "Creating..."
                      : "Transforming..."}
                </>
              ) : (
                <>
                  {promptType === "image-to-prompt" ? (
                    <>
                      <Upload className="mr-2 h-5 w-5" />
                      Analyze Image
                    </>
                  ) : promptType === "image-to-video" ? (
                    <>
                      <Upload className="mr-2 h-5 w-5" />
                      Create Video Prompt
                    </>
                  ) : (
                    "Transform Prompt"
                  )}
                </>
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
              <div className="glass-card min-h-[300px] flex items-center justify-center">
                <div className="text-center space-y-4">
                  <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
                  <p className="text-muted-foreground">
                    {promptType === "image-to-prompt"
                      ? "Analyzing your image..."
                      : promptType === "image-to-video"
                        ? "Creating video prompt..."
                        : "Processing your prompt..."}
                  </p>
                  <p className="text-sm text-muted-foreground/70 animate-pulse">
                    {loadingMessage}
                  </p>
                </div>
              </div>
            ) : enhancedPrompt ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <Switch
                    id="plain-text-toggle"
                    checked={showPlainText}
                    onCheckedChange={setShowPlainText}
                  />
                  <Label
                    htmlFor="plain-text-toggle"
                    className="cursor-pointer text-sm"
                  >
                    Show as plain text
                  </Label>
                </div>
                <div className="glass-card p-6 min-h-[300px] overflow-auto">
                  <pre className="whitespace-pre-wrap text-sm font-mono">
                    {showPlainText
                      ? getPlainText(enhancedPrompt)
                      : enhancedPrompt}
                  </pre>
                </div>

                {/* Save Form */}
                <div className="glass-card p-4 space-y-3 border-primary/30">
                  <h3 className="font-semibold text-sm">Save Prompt Details</h3>
                  <div className="space-y-2">
                    <Label htmlFor="prompt-title" className="text-sm">
                      Title
                    </Label>
                    <input
                      id="prompt-title"
                      type="text"
                      placeholder="Give this prompt a title..."
                      value={promptTitle}
                      onChange={(e) => setPromptTitle(e.target.value)}
                      className="flex h-9 w-full rounded-sm border border-input bg-background px-3 py-1 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 glass-card"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prompt-category" className="text-sm">
                      Category
                    </Label>
                    <select
                      id="prompt-category"
                      value={promptCategory}
                      onChange={(e) => setPromptCategory(e.target.value)}
                      className="flex h-9 w-full rounded-sm border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 glass-card"
                    >
                      <option value="general">General</option>
                      <option value="creative">Creative</option>
                      <option value="image">Image</option>
                      <option value="video">Video</option>
                      <option value="coding">Coding</option>
                      <option value="analytical">Analytical</option>
                      <option value="conversational">Conversational</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2 flex-wrap">
                  {/* Elite/Beast Members: Use in Chat/Creator button */}
                  {(profile?.is_beast || profile?.is_elite) && (
                    <Button
                      onClick={() => {
                        const plainText = getPlainText(enhancedPrompt);
                        // Route image/video prompts to Creator, others to Chat
                        const isImagePrompt =
                          promptType === "image" ||
                          promptType === "image-to-prompt" ||
                          promptCategory === "image";
                        const isVideoPrompt =
                          promptType === "video" ||
                          promptType === "image-to-video" ||
                          promptCategory === "video";

                        if (isImagePrompt || isVideoPrompt) {
                          navigate("/creator", {
                            state: {
                              prompt: plainText,
                              type: isImagePrompt ? "image" : "video",
                              imageUrl: uploadedImage || undefined,
                            },
                          });
                        } else {
                          const newChatId = crypto.randomUUID();
                          navigate(`/chat/${newChatId}`, {
                            state: {
                              initialPrompt: plainText,
                            },
                          });
                        }
                      }}
                      className="gap-2 btn-glow"
                    >
                      {promptType === "image" ||
                      promptType === "image-to-prompt" ||
                      promptCategory === "image" ? (
                        <>
                          <ImageIcon className="h-4 w-4" />
                          Create Image
                        </>
                      ) : promptType === "video" ||
                        promptType === "image-to-video" ||
                        promptCategory === "video" ? (
                        <>
                          <Video className="h-4 w-4" />
                          Create Video
                        </>
                      ) : (
                        <>
                          <MessageSquare className="h-4 w-4" />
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
                          navigate("/creator", {
                            state: {
                              prompt: plainText,
                              type: "image",
                            },
                          });
                        }}
                        className="gap-2"
                        variant="outline"
                      >
                        <Sparkles className="h-4 w-4" />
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
                    <Edit2 className="h-4 w-4" />
                    Edit
                  </Button>
                  <Button
                    onClick={handleCopy}
                    variant="outline"
                    className="gap-2"
                  >
                    <Copy className="h-4 w-4" />
                    Copy
                  </Button>
                  <Button
                    onClick={handleSave}
                    variant="outline"
                    className={`gap-2 ${isSaved ? "text-accent" : ""}`}
                    disabled={isSaved}
                  >
                    <Heart
                      className={`h-4 w-4 ${isSaved ? "fill-current" : ""}`}
                    />
                    {isSaved ? "Saved" : "Save"}
                  </Button>
                  <Button
                    onClick={handleDownload}
                    variant="outline"
                    className="gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                  <Button
                    onClick={handleTransform}
                    variant="outline"
                    className="gap-2"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Regenerate
                  </Button>
                </div>

                {usageNotes && (
                  <details className="glass-card p-4">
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
              <div className="glass-card min-h-[300px] flex items-center justify-center">
                <p className="text-muted-foreground text-center">
                  Your enhanced prompt will appear here
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Edit Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent className="glass-card max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Prompt</DialogTitle>
              <DialogDescription>
                Make changes to your prompt before saving
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="edit-title">Title</Label>
                <Input
                  id="edit-title"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="edit-category">Category</Label>
                <select
                  id="edit-category"
                  value={editedCategory}
                  onChange={(e) => setEditedCategory(e.target.value)}
                  className="flex h-9 w-full rounded-sm border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 glass-card mt-1"
                >
                  <option value="general">General</option>
                  <option value="creative">Creative</option>
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                  <option value="coding">Coding</option>
                  <option value="analytical">Analytical</option>
                  <option value="conversational">Conversational</option>
                </select>
              </div>
              <div>
                <Label htmlFor="edit-prompt">Enhanced Prompt</Label>
                <Textarea
                  id="edit-prompt"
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
                    toast.success("Prompt updated!");
                  }}
                  className="flex-1 btn-glow"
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
    </div>
  );
}
