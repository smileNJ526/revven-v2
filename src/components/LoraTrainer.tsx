import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, X, Loader2, Info } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface LoraTrainerProps {
  onTrainingComplete: () => void;
}

export const LoraTrainer = ({ onTrainingComplete }: LoraTrainerProps) => {
  const [images, setImages] = useState<File[]>([]);
  const [name, setName] = useState("");
  const [triggerPhrase, setTriggerPhrase] = useState("");
  const [steps, setSteps] = useState(2000);
  const [learningRate, setLearningRate] = useState(0.00009);
  const [isTraining, setIsTraining] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { toast } = useToast();
  const trainingInProgress = useRef(false);

  const MAX_FILE_SIZE_MB = 5;
  const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Filter for valid image types - also accept files with no type (common for HEIC on some browsers)
    const validTypeImages = files.filter(file => {
      if (ALLOWED_TYPES.includes(file.type)) return true;
      // Some browsers report HEIC with empty type or different mime - check extension
      const ext = file.name.toLowerCase().split('.').pop();
      if (ext === 'heic' || ext === 'heif') return true;
      return false;
    });
    const invalidTypeCount = files.length - validTypeImages.length;
    
    if (invalidTypeCount > 0) {
      toast({
        title: "Invalid file type",
        description: `${invalidTypeCount} file(s) skipped. Only JPEG, PNG, WebP, and HEIC images are allowed.`,
        variant: "destructive",
      });
    }
    
    // Filter for valid file size
    const validSizeImages = validTypeImages.filter(file => file.size <= MAX_FILE_SIZE_BYTES);
    const oversizedCount = validTypeImages.length - validSizeImages.length;
    
    if (oversizedCount > 0) {
      toast({
        title: "File too large",
        description: `${oversizedCount} image(s) skipped. Maximum file size is ${MAX_FILE_SIZE_MB}MB per image.`,
        variant: "destructive",
      });
    }
    
    if (validSizeImages.length + images.length > 15) {
      toast({
        title: "Too many images",
        description: "Maximum 15 images allowed for training",
        variant: "destructive",
      });
      return;
    }

    setImages(prev => [...prev, ...validSizeImages].slice(0, 15));
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleTrain = async () => {
    // Prevent duplicate submissions
    if (trainingInProgress.current) {
      console.log('Training already in progress, ignoring duplicate click');
      return;
    }

    if (images.length < 10) {
      toast({
        title: "Not enough images",
        description: "Please upload at least 10 images for best results",
        variant: "destructive",
      });
      return;
    }

    if (!name.trim()) {
      toast({
        title: "Name required",
        description: "Please give your LoRA a name",
        variant: "destructive",
      });
      return;
    }

    trainingInProgress.current = true;
    setIsTraining(true);
    setUploadProgress(0);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        throw new Error('You must be logged in to train a Clone');
      }

      console.log('Starting training for user:', user.id);

      // Create LoRA record
      const { data: loraRecord, error: insertError } = await supabase
        .from('trained_loras')
        .insert({
          user_id: user.id,
          name: name.trim(),
          trigger_phrase: triggerPhrase.trim() || null,
          training_steps: steps,
          learning_rate: learningRate,
          status: 'training',
          lora_url: '', // Will be updated after training
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Upload images to storage with correct extension based on mime type
      const imagePaths: string[] = [];
      const getExtension = (file: File) => {
        const ext = file.name.toLowerCase().split('.').pop();
        if (ext === 'heic' || ext === 'heif') return 'heic';
        switch (file.type) {
          case 'image/jpeg': return 'jpg';
          case 'image/png': return 'png';
          case 'image/webp': return 'webp';
          default: return 'jpg';
        }
      };
      
      const uploadPromises = images.map(async (image, index) => {
        const ext = getExtension(image);
        const fileName = `${user.id}/${loraRecord.id}/${Date.now()}_${index}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from('lora-training')
          .upload(fileName, image, {
            contentType: image.type,
          });

        if (uploadError) throw uploadError;
        imagePaths.push(fileName);
        setUploadProgress(((index + 1) / images.length) * 50); // 50% for upload
      });

      await Promise.all(uploadPromises);

      // Start training
      const { data: functionData, error: functionError } = await supabase.functions.invoke('train-lora', {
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
        console.error('Edge function error:', functionError);
        const { extractFriendlyError } = await import("@/utils/friendly-errors");
        const msg = await extractFriendlyError(functionError, "Clone training");
        throw new Error(msg);
      }

      // Check if there's an error in the function response
      if (functionData?.error) {
        console.error('Training API error:', functionData.error);
        throw new Error(functionData.error);
      }

      console.log('Training started successfully:', functionData);

      toast({
        title: "Training started!",
        description: "Your Clone is being trained. This may take 10-20 minutes.",
      });

      // Clean up uploaded images
      setImages([]);
      setName("");
      setTriggerPhrase("");
      setUploadProgress(100);
      onTrainingComplete();
    } catch (error: any) {
      console.error('Training error:', error);
      
      // Show user-friendly error message
      const errorMessage = error.message || 'An unexpected error occurred';
      
      toast({
        title: "Training failed",
        description: errorMessage,
        variant: "destructive",
      });
      
      // Also log to console for debugging
      console.error('Full error details:', error);
    } finally {
      trainingInProgress.current = false;
      setIsTraining(false);
      setUploadProgress(0);
    }
  };

  return (
    <Card className="bg-card/50 backdrop-blur">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Train New Clone
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-4 w-4 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>Train a personalized AI model on your photos. Upload 10-15 clear images of yourself in various lighting and angles for best results.</p>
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
          <Label htmlFor="trigger-phrase">
            Trigger Phrase (Optional)
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger className="ml-1">
                  <Info className="h-3 w-3 inline text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent>
                  <p>A unique word or phrase to activate your LoRA in prompts (e.g., "JOHN_PORTRAIT")</p>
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
            More steps = higher quality but longer training time (recommended: 1500-2000)
          </p>
        </div>

        <div className="space-y-2">
          <Label>Upload Training Images ({images.length}/15)</Label>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => document.getElementById('image-upload')?.click()}
              disabled={isTraining || images.length >= 15}
              className="w-full"
            >
              <Upload className="h-4 w-4 mr-2" />
              Select Images
            </Button>
            <input
              id="image-upload"
              type="file"
              accept="image/*"
              multiple
              onChange={handleImageSelect}
              className="hidden"
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Upload 10-15 clear photos (JPEG, PNG, WebP, or HEIC, max 5MB each) in various poses, lighting, and angles.
          </p>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-5 gap-2">
            {images.map((image, index) => (
              <div key={index} className="relative aspect-square">
                <img
                  src={URL.createObjectURL(image)}
                  alt={`Upload ${index + 1}`}
                  className="w-full h-full object-cover rounded-sm"
                />
                {!isTraining && (
                  <button
                    onClick={() => removeImage(index)}
                    className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 hover:bg-destructive/90"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {isTraining && (
          <div className="space-y-2">
            <Progress value={uploadProgress} />
            <p className="text-sm text-muted-foreground text-center">
              {uploadProgress < 50 ? "Uploading images..." : "Training in progress..."}
            </p>
          </div>
        )}

        <Button
          onClick={handleTrain}
          disabled={isTraining || images.length < 10 || !name.trim()}
          className="w-full"
        >
          {isTraining ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Training...
            </>
          ) : (
            "Start Training"
          )}
        </Button>

        {!isTraining && images.length >= 10 && !name.trim() && (
          <p className="text-xs text-destructive text-center">
            Enter a Clone Name above to enable training
          </p>
        )}

        {!isTraining && images.length > 0 && images.length < 10 && (
          <p className="text-xs text-destructive text-center">
            Upload at least {10 - images.length} more image{10 - images.length !== 1 ? 's' : ''} to start training ({images.length}/10 minimum)
          </p>
        )}
      </CardContent>
    </Card>
  );
};