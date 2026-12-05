import { useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Upload, Loader2, Download, Check, Clock, Image as ImageIcon, Camera } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useAuth } from "@/contexts/AuthContext";
import { downloadImage } from "@/lib/image-utils";
import { ContentPolicyModal } from "@/components/ContentPolicyModal";
import { extractContentPolicyError, isContentPolicyError } from "@/utils/contentPolicyError";
import { format } from "date-fns";

// Styles are now loaded from the database

export default function MorphMe() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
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
      
      return data.map(style => ({
        id: style.id,
        name: style.name,
        thumbnail: style.thumbnail_url,
        prompt: style.prompt
      }));
    }
  });

  const saveOutputToLibrary = async (imageUrl: string, styleName: string) => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let publicUrl = imageUrl;

      // If base64, upload to storage first
      if (imageUrl.startsWith('data:')) {
        const base64Data = imageUrl.split(',')[1];
        const mimeMatch = imageUrl.match(/data:([^;]+);/);
        const mimeType = mimeMatch?.[1] || 'image/png';
        const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : 'png';
        const fileName = `${user.id}/morph-${Date.now()}.${ext}`;

        const byteString = atob(base64Data);
        const ab = new ArrayBuffer(byteString.length);
        const ia = new Uint8Array(ab);
        for (let i = 0; i < byteString.length; i++) {
          ia[i] = byteString.charCodeAt(i);
        }
        const blob = new Blob([ab], { type: mimeType });

        const { error: uploadError } = await supabase.storage
          .from('user-images')
          .upload(fileName, blob, { contentType: mimeType, upsert: false });

        if (uploadError) {
          console.error('Morph auto-save upload error:', uploadError);
          return;
        }

        const { data: urlData } = supabase.storage
          .from('user-images')
          .getPublicUrl(fileName);
        publicUrl = urlData.publicUrl;
      }

      const { error: insertError } = await supabase.from('user_images').insert({
        user_id: user.id,
        image_url: publicUrl,
        title: `Morph Me - ${styleName}`,
        prompt_used: `Morph Me style: ${styleName}`,
        model_used: 'morph-me',
      });

      if (insertError) {
        console.error('Morph auto-save insert error:', insertError);
        return;
      }

      setOutputSaved(true);
      queryClient.invalidateQueries({ queryKey: ['userImages'] });
      queryClient.invalidateQueries({ queryKey: ['morph-history'] });
    } catch (err) {
      console.error('Morph auto-save failed:', err);
    } finally {
      savingRef.current = false;
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "File too large",
          description: "Please upload an image smaller than 10MB",
          variant: "destructive"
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

  const handleDownload = async (format: 'png' | 'jpg') => {
    if (!transformedImage) return;
    
    try {
      const filename = `morph-me-${Date.now()}`;
      await downloadImage(transformedImage, filename, format);
      toast({
        title: "Download started",
        description: `Your transformed image is being downloaded as ${format.toUpperCase()}`
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Failed to download image",
        variant: "destructive"
      });
    }
  };

  const pollMorphResult = async (requestId: string): Promise<string> => {
    for (let attempt = 0; attempt < 60; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, attempt < 3 ? 1500 : 2500));

      const { data, error } = await supabase.functions.invoke("check-image-status", {
        body: { requestId, model: "morphGptImage15" }
      });

      if (error) throw error;
      if (data?.status === "success" && data?.imageUrl) return data.imageUrl;
      if (data?.status === "failed") throw new Error(data.error || "Morph transformation failed");
    }

    throw new Error("The transformation is taking longer than expected. Please try again in a moment.");
  };

  const handleStyleSelect = async (style: { id: string; name: string; thumbnail: string; prompt: string }) => {
    if (!uploadedImage) {
      toast({
        title: "No image uploaded",
        description: "Please upload a selfie first",
        variant: "destructive"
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
          prompt: style.prompt
        }
      });

      if (error) {
        // Check for content policy violation
        const policyError = await extractContentPolicyError(error);
        if (policyError) {
          setContentPolicyError({
            isOpen: true,
            explanation: policyError.explanation
          });
          return; // Don't throw, modal will handle it
        }
        throw error;
      }

      const imageUrl = data?.image || (data?.status === "processing" && data?.requestId
        ? await pollMorphResult(data.requestId)
        : null);

      if (imageUrl) {
        setTransformedImage(imageUrl);
        setOutputSaved(false);
        toast({
          title: "Transformation complete!",
          description: `Your selfie has been transformed into ${style.name} style`
        });
        // Auto-save to library
        saveOutputToLibrary(imageUrl, style.name);
      }
    } catch (error) {
      console.error("Transformation error:", error);
      const { getFriendlyErrorMessage } = await import("@/utils/friendly-errors");
      toast({
        title: "Transformation failed",
        description: getFriendlyErrorMessage(error instanceof Error ? error.message : null, "Morph"),
        variant: "destructive"
      });
    } finally {
      setIsTransforming(false);
    }
  };

  const isBeastOrElite = profile?.is_beast || profile?.is_elite;

  if (!isBeastOrElite) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Alert className="glass-card border-primary/30">
          <AlertDescription>
            Morph Me is a Beast Mode exclusive feature. Upgrade to Beast Mode to transform your selfies into amazing artistic styles!
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen rounded-2xl bg-background">
        <div className="container mx-auto px-4 py-8 max-w-6xl">
          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Morph Me 🔥
            </h1>
            <p className="text-muted-foreground">
              Upload your selfie and transform it into amazing artistic styles
            </p>
          </div>

          {/* Upload Section */}
          <Card className="glass-card border-primary/30 p-6 mb-8">
            <div className="flex flex-col items-center justify-center">
              {!uploadedImage ? (
                <div className="w-full space-y-4">
                  {/* Take Photo button (mobile camera) */}
                  <label className="w-full cursor-pointer block">
                    <div className="flex flex-col items-center justify-center border-2 border-dashed border-primary/50 rounded-sm p-8 hover:border-primary transition-colors bg-primary/5">
                      <Camera className="h-12 w-12 text-primary mb-4" />
                      <p className="text-lg font-medium mb-2">Take a Photo</p>
                      <p className="text-sm text-muted-foreground">
                        Use your camera to snap a selfie
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                  </label>
                  
                  {/* Upload from gallery/files */}
                  <label className="w-full cursor-pointer block">
                    <div className="flex flex-col items-center justify-center border-2 border-dashed border-primary/30 rounded-sm p-8 hover:border-primary/50 transition-colors">
                      <Upload className="h-10 w-10 text-muted-foreground mb-3" />
                      <p className="text-base font-medium mb-1">Upload from Gallery</p>
                      <p className="text-sm text-muted-foreground">
                        Select an existing photo (max 10MB)
                      </p>
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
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
                      className="max-w-md w-full rounded-sm shadow-lg"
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
            <Card className="glass-card border-primary/30 p-6 mb-8">
              <h2 className="text-2xl font-bold mb-4">Your Transformed Selfie</h2>
              <div className="flex flex-col items-center gap-4">
                <img
                  src={transformedImage}
                  alt="Transformed selfie"
                  className="max-w-md w-full rounded-sm shadow-lg"
                />
                <div className="flex gap-2 w-full max-w-md">
                  <Button
                    onClick={() => handleDownload('png')}
                    variant="outline"
                    className="flex-1 gap-2"
                  >
                    <Download className="h-4 w-4" />
                    PNG
                  </Button>
                  <Button
                    onClick={() => handleDownload('jpg')}
                    variant="outline"
                    className="flex-1 gap-2"
                  >
                    <Download className="h-4 w-4" />
                    JPG
                  </Button>
                </div>
                {outputSaved && (
                  <p className="text-sm text-primary flex items-center gap-1">
                    <Check className="h-4 w-4" />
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
                <p className="text-center text-muted-foreground py-8">No styles available at the moment.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {styleOptions.map((style) => (
                  <Card
                    key={style.id}
                    className={`glass-card border-primary/30 overflow-hidden cursor-pointer transition-all hover:scale-105 hover:border-primary/50 ${
                      selectedStyle === style.id && isTransforming ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => handleStyleSelect(style)}
                  >
                    <div className="aspect-square overflow-hidden bg-muted/30">
                      <img
                        src={style.thumbnail}
                        alt={style.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold text-lg mb-1">{style.name}</h3>
                      {selectedStyle === style.id && isTransforming && (
                        <div className="flex items-center gap-2 text-primary">
                          <Loader2 className="h-4 w-4 animate-spin" />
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
              <Clock className="h-5 w-5 text-primary" />
              <h2 className="text-2xl font-bold">My Morph History</h2>
            </div>
            {historyLoading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : morphHistory.length === 0 ? (
              <Card className="glass-card border-primary/30 p-8 text-center">
                <ImageIcon className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No morph history yet. Transform a selfie to get started!</p>
              </Card>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {morphHistory.map((item) => (
                  <Card key={item.id} className="glass-card border-primary/30 overflow-hidden group">
                    <div className="aspect-square overflow-hidden bg-muted/30">
                      <img
                        src={item.image_url}
                        alt={item.title || "Morph result"}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-sm font-medium truncate">{item.title?.replace('Morph Me - ', '') || 'Untitled'}</p>
                      <p className="text-xs text-muted-foreground">{format(new Date(item.created_at), 'MMM d, yyyy')}</p>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full gap-1 mt-1"
                        onClick={() => downloadImage(item.image_url, `morph-${item.id}`, 'png')}
                      >
                        <Download className="h-3 w-3" />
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
      <ContentPolicyModal
        isOpen={contentPolicyError?.isOpen || false}
        onClose={() => setContentPolicyError(null)}
        explanation={contentPolicyError?.explanation || ''}
        featureType="morph"
      />
    </div>
  );
}
