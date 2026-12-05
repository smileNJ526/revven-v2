import { useState, useEffect } from "react";
import { LoraTrainer } from "@/components/LoraTrainer";
import { LoraManager } from "@/components/LoraManager";
import { Crown, Loader2, ImageIcon, Download } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useClone, CloneInfo } from "@/contexts/CloneContext";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useQuery } from "@tanstack/react-query";
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useNavigate } from "react-router";
import { toast } from "sonner";

export default function Clones() {
  const { user } = useAuth();
  const { activeClone, setActiveClone } = useClone();
  const navigate = useNavigate();
  const [loraRefreshTrigger, setLoraRefreshTrigger] = useState(0);
  const [trainingCount, setTrainingCount] = useState(0);
  const [selectedImage, setSelectedImage] = useState<{ url: string; title: string; prompt: string } | null>(null);

  // Check for training LoRAs
  useEffect(() => {
    const checkTrainingStatus = async () => {
      if (!user?.id) return;
      const { data, error } = await supabase
        .from('trained_loras')
        .select('id, status')
        .eq('user_id', user.id)
        .eq('status', 'training');
      if (!error && data) setTrainingCount(data.length);
    };
    checkTrainingStatus();
    const interval = setInterval(checkTrainingStatus, 30000);
    return () => clearInterval(interval);
  }, [user?.id]);

  // Fetch user's trained clones to get trigger phrases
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

  // Fetch clone-generated images
  const { data: cloneImages, isLoading: imagesLoading } = useQuery({
    queryKey: ["cloneImages", user?.id, trainedClones],
    queryFn: async () => {
      if (!user?.id || !trainedClones?.length) return [];

      const triggerPhrases = trainedClones
        .map((c) => c.trigger_phrase)
        .filter((t): t is string => !!t && t.trim().length > 0);

      // Primary matching: [Clone] tag OR trigger phrase in prompt
      const filterParts: string[] = ["title.ilike.%[Clone]%"];
      triggerPhrases.forEach((tp) => filterParts.push(`prompt_used.ilike.%${tp}%`));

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
          fallbackQuery = fallbackQuery.gte("created_at", earliestCloneCreatedAt);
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
    sessionStorage.setItem('creator-active-tab', 'image');
    toast.success(`Clone "${clone.name}" selected! Navigating to Creator Studio...`);
    setTimeout(() => navigate('/creator'), 500);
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

  const { data: profile } = useUserProfile();
  const isProOrAdmin = profile?.is_beast || profile?.is_admin || profile?.is_elite;

  return (
    <div className="min-h-screen rounded-2xl bg-background">
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Clone Myself
          </h1>
          <p className="text-muted-foreground">
            Train personalized AI models on your photos to generate images of yourself
          </p>
        </div>

        {!isProOrAdmin ? (
          <AlertDialog open={true}>
            <AlertDialogContent className="glass-card border-primary/30">
              <AlertDialogHeader>
                <div className="flex justify-center mb-4">
                  <Crown className="h-16 w-16 text-primary" />
                </div>
                <AlertDialogTitle className="text-center text-2xl">Pro Members Only</AlertDialogTitle>
                <AlertDialogDescription className="text-center">
                  Clone training is exclusively for Pro members. Train personalized AI models on your photos to generate custom images.
                </AlertDialogDescription>
              </AlertDialogHeader>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <div className="space-y-6">
            {trainingCount > 0 && (
              <Alert className="bg-warning/10 border-warning">
                <Loader2 className="h-4 w-4 animate-spin" />
                <AlertDescription>
                  <span className="font-medium">{trainingCount} Clone{trainingCount > 1 ? 's' : ''} training in background</span>
                  <span className="text-muted-foreground ml-2">
                    Training typically takes 10-20 minutes. You can continue using the app while training completes.
                  </span>
                </AlertDescription>
              </Alert>
            )}

            <div className="bg-card/30 backdrop-blur border border-primary/20 rounded-sm p-6 mb-6">
              <h2 className="text-xl font-semibold mb-2">How Clone Training Works</h2>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>• Upload 10-30 clear photos of yourself in various poses, lighting conditions, and angles</p>
                <p>• The AI will train a personalized model (LoRA) that learns your unique features</p>
                <p>• Training takes 10-20 minutes and produces a reusable model</p>
                <p>• Use your trained Clone in Creator Studio to generate unlimited images of yourself</p>
                <p>• Optional: Add a trigger phrase to activate your Clone in prompts</p>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <LoraTrainer onTrainingComplete={() => setLoraRefreshTrigger(prev => prev + 1)} />
              <LoraManager 
                onSelectLora={handleSelectLora}
                selectedLoraId={activeClone?.id}
                refreshTrigger={loraRefreshTrigger}
              />
            </div>

          </div>
        )}
      </div>

      {/* Image Preview Dialog */}
      <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
        <DialogContent className="max-w-3xl p-2 sm:p-4 bg-background/95 backdrop-blur border-border">
          <DialogTitle className="sr-only">{selectedImage?.title}</DialogTitle>
          {selectedImage && (
            <div className="space-y-3">
              <img
                src={selectedImage.url}
                alt={selectedImage.title}
                className="w-full max-h-[70vh] object-contain rounded-lg"
              />
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="text-xs text-muted-foreground truncate flex-1" title={selectedImage.prompt}>
                  {selectedImage.prompt.substring(0, 100) || "Clone image"}
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 shrink-0"
                  onClick={() => handleDownloadImage(selectedImage.url, `clone-image.png`)}
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}