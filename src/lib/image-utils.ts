/**
 * Convert an image URL to a different format
 * @param imageUrl - Source image URL (can be data URL or regular URL)
 * @param format - Target format ('png' | 'jpeg')
 * @param quality - Quality for JPEG (0-1), default 0.95
 * @returns Promise<string> - Data URL of converted image
 */
export const convertImageFormat = async (
  imageUrl: string,
  format: 'png' | 'jpeg',
  quality: number = 0.95
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }
      
      // Fill white background for JPEG (no transparency)
      if (format === 'jpeg') {
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      
      ctx.drawImage(img, 0, 0);
      
      const mimeType = format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const dataUrl = canvas.toDataURL(mimeType, quality);
      resolve(dataUrl);
    };
    
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = imageUrl;
  });
};

/**
 * Download an image in specified format
 * @param imageUrl - Source image URL
 * @param filename - Base filename (without extension)
 * @param format - Download format ('png' | 'jpg')
 */
export const downloadImage = async (
  imageUrl: string,
  filename: string,
  format: 'png' | 'jpg'
): Promise<void> => {
  const { mobileDownloadDataUrl } = await import('@/lib/mobile-download');
  
  try {
    const convertedFormat = format === 'jpg' ? 'jpeg' : 'png';
    const convertedImage = await convertImageFormat(imageUrl, convertedFormat);
    const fullFilename = `${filename}.${format}`;
    
    mobileDownloadDataUrl(convertedImage, fullFilename);
  } catch (error) {
    console.error('Failed to download image:', error);
    throw error;
  }
};
