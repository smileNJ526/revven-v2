import { useRef, useState, forwardRef, useImperativeHandle } from "react";
import { Button } from "@/components/ui/button";
import { Paperclip, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { isImageFile, processChatImage, ProcessedImage } from "@/lib/chat-image-upload";

/**
 * v2 restyle of src/components/chat/FileUpload.tsx.
 * Behavior parity: document/image attachment via storage + process-document.
 */
interface V2FileUploadProps {
  onFileProcessed: (fileInfo: { name: string; text: string; path: string; file?: File }) => void;
  onImageProcessed?: (imageInfo: ProcessedImage) => void;
  /** Skip upload/processing on attach — hand back the raw file so the
      consumer can upload + process after the user hits send. */
  deferUpload?: boolean;
}

export interface V2FileUploadRef {
  triggerUpload: () => void;
}

export const V2FileUpload = forwardRef<V2FileUploadRef, V2FileUploadProps>(
  ({ onFileProcessed, onImageProcessed, deferUpload = false }, ref) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [, setSelectedFile] = useState<File | null>(null);

    useImperativeHandle(ref, () => ({
      triggerUpload: () => {
        fileInputRef.current?.click();
      },
    }));

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        const fileExtension = file.name.split(".").pop()?.toLowerCase();
        const isPdf = fileExtension === "pdf" || file.type === "application/pdf";

        const maxPdfSize = 10 * 1024 * 1024;
        const maxOtherSize = 20 * 1024 * 1024;

        if (isPdf && file.size > maxPdfSize) {
          const fileSizeMB = (file.size / 1024 / 1024).toFixed(1);
          v2Toast.error({
            description: `PDF files must be less than 10MB. This file is ${fileSizeMB}MB. Try compressing it or splitting into smaller documents.`,
          });
          return;
        }

        if (!isPdf && file.size > maxOtherSize) {
          v2Toast.error({ description: "File size must be less than 20MB" });
          return;
        }

        const allowedTypes = [
          "application/pdf",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "application/vnd.ms-excel",
          "text/plain",
          "text/markdown",
          "application/json",
          "image/png",
          "image/jpeg",
          "image/jpg",
          "image/gif",
          "image/webp",
        ];

        const allowedExtensions = ["pdf", "docx", "doc", "xlsx", "xls", "txt", "md", "json", "png", "jpg", "jpeg", "gif", "webp"];

        const isValidMimeType = allowedTypes.includes(file.type);
        const isValidExtension = fileExtension && allowedExtensions.includes(fileExtension);

        if (!isValidMimeType && !isValidExtension) {
          v2Toast.error({
            description: "Unsupported file type. Please upload PDF, DOCX, XLSX, TXT, MD, JSON, or image files (PNG, JPG, GIF, WebP).",
          });
          return;
        }

        setSelectedFile(file);
        handleUpload(file);
      }
    };

    const handleUpload = async (file: File) => {
      setIsUploading(true);
      const abortController = new AbortController();

      const uploadTimeout = setTimeout(() => {
        abortController.abort();
        v2Toast.error({
          description: "Upload timed out after 2 minutes. Please try a smaller file or check your connection.",
        });
        setIsUploading(false);
        setSelectedFile(null);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }, 120000);

      try {
        if (isImageFile(file) && onImageProcessed) {
          v2Toast({ description: "Attaching image..." });
          const image = await processChatImage(file);
          onImageProcessed(image);

          setSelectedFile(null);
          return;
        }

        if (deferUpload) {
          onFileProcessed({ name: file.name, text: "", path: "", file });
          setSelectedFile(null);
          return;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) throw new Error("Not authenticated");

        const sanitizedName = file.name.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9._-]/g, "");
        const fileName = `${user.id}/${Date.now()}-${sanitizedName}`;

        v2Toast({ description: "Uploading file..." });

        const { error: uploadError } = await supabase.storage.from("chat-documents").upload(fileName, file);

        if (uploadError) {
          console.error("Storage upload error:", uploadError);
          throw new Error(`Storage upload failed: ${uploadError.message}`);
        }

        if (abortController.signal.aborted) return;

        v2Toast({ description: "Processing document..." });

        const { data, error: processError } = await supabase.functions.invoke("process-document", {
          body: { filePath: fileName },
        });

        if (abortController.signal.aborted) return;
        if (processError) throw processError;

        v2Toast.success({ description: "Document uploaded and processed" });

        onFileProcessed({
          name: file.name,
          text: data.text,
          path: fileName,
        });

        setSelectedFile(null);
      } catch (error) {
        if (abortController.signal.aborted) return;
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Error uploading file:", errorMessage, error);
        v2Toast.error({ description: `Failed to upload document: ${errorMessage}` });
      } finally {
        clearTimeout(uploadTimeout);
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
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
          aria-label="Attach document"
        >
          {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Paperclip className="h-5 w-5" />}
        </Button>
      </>
    );
  },
);

V2FileUpload.displayName = "V2FileUpload";
