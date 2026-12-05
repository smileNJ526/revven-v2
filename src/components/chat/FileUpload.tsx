import { useRef, useState, forwardRef, useImperativeHandle } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, X, FileText, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { isImageFile, processChatImage, ProcessedImage } from "@/lib/chat-image-upload";

interface FileUploadProps {
  onFileProcessed: (fileInfo: { name: string; text: string; path: string }) => void;
  onImageProcessed?: (imageInfo: ProcessedImage) => void;
}

export interface FileUploadRef {
  triggerUpload: () => void;
}

export const FileUpload = forwardRef<FileUploadRef, FileUploadProps>(({ onFileProcessed, onImageProcessed }, ref) => {

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Expose triggerUpload method via ref
  useImperativeHandle(ref, () => ({
    triggerUpload: () => {
      fileInputRef.current?.click();
    }
  }));

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const fileExtension = file.name.split('.').pop()?.toLowerCase();
      const isPdf = fileExtension === 'pdf' || file.type === 'application/pdf';
      
      // PDF has a stricter size limit (10MB) due to processing constraints
      const maxPdfSize = 10 * 1024 * 1024; // 10MB for PDFs
      const maxOtherSize = 20 * 1024 * 1024; // 20MB for other files
      
      if (isPdf && file.size > maxPdfSize) {
        const fileSizeMB = (file.size / 1024 / 1024).toFixed(1);
        toast.error(`PDF files must be less than 10MB. This file is ${fileSizeMB}MB. Try compressing it or splitting into smaller documents.`);
        return;
      }
      
      if (!isPdf && file.size > maxOtherSize) {
        toast.error("File size must be less than 20MB");
        return;
      }

      // Check file type (both MIME type and extension for reliability)
      // Now includes image types for screenshot/image analysis
      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-excel',
        'text/plain',
        'text/markdown',
        'application/json',
        // Image types added for screenshot/image analysis
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/gif',
        'image/webp'
      ];

      const allowedExtensions = ['pdf', 'docx', 'doc', 'xlsx', 'xls', 'txt', 'md', 'json', 'png', 'jpg', 'jpeg', 'gif', 'webp'];
      
      const isValidMimeType = allowedTypes.includes(file.type);
      const isValidExtension = fileExtension && allowedExtensions.includes(fileExtension);

      if (!isValidMimeType && !isValidExtension) {
        toast.error("Unsupported file type. Please upload PDF, DOCX, XLSX, TXT, MD, JSON, or image files (PNG, JPG, GIF, WebP).");
        return;
      }

      setSelectedFile(file);
      handleUpload(file);
    }
  };

  const handleUpload = async (file: File) => {
    setIsUploading(true);
    const abortController = new AbortController();

    // 2-minute timeout for the entire upload + processing pipeline
    const uploadTimeout = setTimeout(() => {
      abortController.abort();
      toast.error("Upload timed out after 2 minutes. Please try a smaller file or check your connection.");
      setIsUploading(false);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }, 120000);

    try {
      // If the user attached an image, route through the image pipeline so the
      // model actually receives it as vision input — NOT as a document whose
      // "text" is binary garbage. Fixes: "AI says it can't see the image".
      if (isImageFile(file) && onImageProcessed) {
        toast.info("Attaching image...");
        const image = await processChatImage(file);
        onImageProcessed(image);
        toast.success("Image attached");
        setSelectedFile(null);
        return;
      }

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');


      // Upload to storage
      const sanitizedName = file.name
        .toLowerCase()
        .replace(/\s+/g, '_')
        .replace(/[^a-z0-9._-]/g, '');
      const fileName = `${user.id}/${Date.now()}-${sanitizedName}`;
      
      toast.info("Uploading file...");
      
      const { error: uploadError } = await supabase.storage
        .from('chat-documents')
        .upload(fileName, file);

      if (uploadError) {
        console.error('Storage upload error:', uploadError);
        throw new Error(`Storage upload failed: ${uploadError.message}`);
      }

      if (abortController.signal.aborted) return;
      
      toast.info("Processing document...");

      // Process document
      const { data, error: processError } = await supabase.functions.invoke('process-document', {
        body: { filePath: fileName }
      });

      if (abortController.signal.aborted) return;
      if (processError) throw processError;

      toast.success("Document uploaded and processed");
      
      onFileProcessed({
        name: file.name,
        text: data.text,
        path: fileName
      });

      setSelectedFile(null);
    } catch (error) {
      if (abortController.signal.aborted) return;
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('Error uploading file:', errorMessage, error);
      toast.error(`Failed to upload document: ${errorMessage}`);
    } finally {
      clearTimeout(uploadTimeout);
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileSelect}
        accept=".pdf,.docx,.doc,.xlsx,.xls,.txt,.md,.json,.png,.jpg,.jpeg,.gif,.webp"
        className="hidden"
      />
      
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={handleButtonClick}
        disabled={isUploading}
        title="Attach document"
      >
        {isUploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Paperclip className="h-5 w-5" />
        )}
      </Button>
    </>
  );
});

FileUpload.displayName = "FileUpload";
