import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Image as ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

// Compress image to stay under maxBytes by reducing quality and/or dimensions
async function compressImage(file: File, maxBytes: number): Promise<{ file: File; base64: string }> {
  const img = new window.Image();
  const url = URL.createObjectURL(file);
  
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
  
  URL.revokeObjectURL(url);

  // For large images, start with aggressive downscaling
  const maxDim = 1600;
  
  let scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  let quality = file.size > 5 * 1024 * 1024 ? 0.6 : 0.8;
  let result: { blob: Blob; base64: string } | null = null;
  
  // Try up to 12 attempts with progressively lower quality and scale
  for (let attempt = 0; attempt < 12; attempt++) {
    const canvas = document.createElement('canvas');
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);
    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, width, height);
    
    const base64 = canvas.toDataURL('image/jpeg', quality);
    // base64 string length in bytes ≈ base64.length (each char = 1 byte in ASCII)
    // but the actual image blob size is what matters for upload
    const blob = await (await fetch(base64)).blob();
    
    console.log(`[Compress] attempt ${attempt}: ${width}x${height} q=${quality.toFixed(2)} → ${(blob.size / 1024 / 1024).toFixed(2)}MB`);
    
    if (blob.size <= maxBytes) {
      result = { blob, base64 };
      break;
    }
    
    // Reduce quality first, then scale down
    if (quality > 0.3) {
      quality -= 0.1;
    } else {
      scale *= 0.7;
      quality = 0.5;
    }
  }
  
  if (!result) {
    // Last resort: very small image
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(img.width, 800);
    canvas.height = Math.round(canvas.width * (img.height / img.width));
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', 0.2);
    const blob = await (await fetch(base64)).blob();
    result = { blob, base64 };
  }
  
  const compressedFile = new File([result.blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' });
  return { file: compressedFile, base64: result.base64 };
}

interface ImageUploadProps {
  onImageProcessed: (imageInfo: { name: string; base64: string; url: string; path: string }) => void;
}

export const ImageUpload = ({ onImageProcessed }: ImageUploadProps) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    let file = event.target.files?.[0];
    if (!file) return;

    const isHeic = /\.(heic|heif)$/i.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif';

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
    if (!isHeic && !validTypes.includes(file.type)) {
      toast.error("Please upload a valid image (JPG, PNG, WEBP, GIF, or HEIC)");
      return;
    }

    // Validate file size (max 30MB)
    if (file.size > 30 * 1024 * 1024) {
      toast.error("Image must be less than 30MB");
      return;
    }

    setIsProcessing(true);

    // Auto-convert HEIC → JPG
    if (isHeic) {
      try {
        toast.info("Converting HEIC to JPG...");
        const heic2any = (await import('heic2any')).default;
        const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
        const jpgBlob = Array.isArray(converted) ? converted[0] : converted;
        file = new File([jpgBlob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' });
      } catch (err) {
        console.error('HEIC conversion failed:', err);
        toast.error("Could not convert HEIC image. Please save it as JPG and try again.");
        setIsProcessing(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }
    }

    setIsProcessing(true);

    try {
      // Always compress to stay under Claude's payload and multi-image dimension limits
      let fileToUpload = file;
      let base64: string;
      
      if (file.size > 750 * 1024) {
        toast.info("Compressing image...");
        const compressed = await compressImage(file, 900 * 1024);
        fileToUpload = compressed.file;
        base64 = compressed.base64;
        console.log(`Image compressed: ${(file.size / 1024 / 1024).toFixed(1)}MB → ${(compressed.file.size / 1024 / 1024).toFixed(1)}MB`);
      } else {
        // Convert to base64
        base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      // Upload to Supabase storage
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error("You must be logged in to upload images");
        return;
      }

      // Sanitize filename - replace spaces and special characters
      const uploadName = fileToUpload.name;
      const sanitizedName = uploadName
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9._-]/g, '');
      const fileName = `${user.id}/${Date.now()}-${sanitizedName}`;
      const { error: uploadError } = await supabase.storage
        .from('chat-images')
        .upload(fileName, fileToUpload, {
          contentType: fileToUpload.type,
          upsert: false
        });

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('chat-images')
        .getPublicUrl(fileName);

      onImageProcessed({
        name: uploadName,
        base64,
        url: publicUrl,
        path: fileName
      });

      toast.success("Image attached");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error processing image:', errorMessage, error);
      toast.error(`Failed to upload image: ${errorMessage}`);
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/jpg,image/png,image/webp,image/gif,image/heic,image/heif,.heic,.heif"
        onChange={handleFileSelect}
        className="hidden"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => fileInputRef.current?.click()}
        disabled={isProcessing}
        title="Attach image"
        className="flex-shrink-0"
      >
        {isProcessing ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <ImageIcon className="h-5 w-5" />
        )}
      </Button>
    </>
  );
};
