import { supabase } from "@/integrations/supabase/client";

export interface ProcessedImage {
  name: string;
  base64: string;
  url: string;
  path: string;
}

// Compress image to stay under maxBytes by reducing quality and/or dimensions
export async function compressImage(file: File, maxBytes: number): Promise<{ file: File; base64: string }> {
  const img = new window.Image();
  const url = URL.createObjectURL(file);

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });

  URL.revokeObjectURL(url);

  const maxDim = 1600;
  let scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  let quality = file.size > 5 * 1024 * 1024 ? 0.6 : 0.8;
  let result: { blob: Blob; base64: string } | null = null;

  for (let attempt = 0; attempt < 12; attempt++) {
    const canvas = document.createElement('canvas');
    const width = Math.round(img.width * scale);
    const height = Math.round(img.height * scale);
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, width, height);

    const base64 = canvas.toDataURL('image/jpeg', quality);
    const blob = await (await fetch(base64)).blob();

    if (blob.size <= maxBytes) {
      result = { blob, base64 };
      break;
    }

    if (quality > 0.3) {
      quality -= 0.1;
    } else {
      scale *= 0.7;
      quality = 0.5;
    }
  }

  if (!result) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(img.width, 800);
    canvas.height = Math.round(canvas.width * (img.height / img.width));
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', 0.2);
    const blob = await (await fetch(base64)).blob();
    result = { blob, base64 };
  }

  const compressedFile = new File(
    [result.blob],
    file.name.replace(/\.[^.]+$/, '.jpg'),
    { type: 'image/jpeg' }
  );
  return { file: compressedFile, base64: result.base64 };
}

export function isImageFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase();
  const imageExts = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'heic', 'heif'];
  const imageMimes = ['image/png', 'image/jpeg', 'image/jpg', 'image/gif', 'image/webp', 'image/heic', 'image/heif'];
  return imageMimes.includes(file.type) || (!!ext && imageExts.includes(ext));
}

/**
 * Full upload pipeline for a chat image: HEIC conversion, compression,
 * base64 encoding, and storage upload. Mirrors ImageUpload.tsx so the
 * paperclip file button routes images through the same path.
 */
export async function processChatImage(inputFile: File): Promise<ProcessedImage> {
  let file = inputFile;
  const isHeic = /\.(heic|heif)$/i.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif';

  if (isHeic) {
    const heic2any = (await import('heic2any')).default;
    const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
    const jpgBlob = Array.isArray(converted) ? converted[0] : converted;
    file = new File([jpgBlob], file.name.replace(/\.(heic|heif)$/i, '.jpg'), { type: 'image/jpeg' });
  }

  let fileToUpload = file;
  let base64: string;

  if (file.size > 750 * 1024) {
    const compressed = await compressImage(file, 900 * 1024);
    fileToUpload = compressed.file;
    base64 = compressed.base64;
  } else {
    base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("You must be logged in to upload images");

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
      upsert: false,
    });

  if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);

  const { data: { publicUrl } } = supabase.storage
    .from('chat-images')
    .getPublicUrl(fileName);

  return { name: uploadName, base64, url: publicUrl, path: fileName };
}
