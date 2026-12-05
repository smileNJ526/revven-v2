import { useState } from "react";
import { Upload, File as FileIcon, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/kb/DocumentUpload.tsx.
 *
 * Behavior parity (backend OUT OF SCOPE — calls reused verbatim):
 *  - Same accepted extensions/MIME types + same validation messages.
 *  - Same size limits: PDF 10MB, other 200MB, total KB storage 5GB.
 *  - Same storage bucket "knowledge-base-docs", same sanitized
 *    `${kbId}/${Date.now()}-${sanitizedName}` path + contentType overrides.
 *  - Same `knowledge_base_documents` insert (status "processing", content "").
 *  - Same "process-kb-document" edge fn invoke ({ documentId, kbId, filePath }).
 *  - Same 5s post-upload poll for failed docs with identical error mapping.
 * Only styling is restyled to v2 tokens; sonner toasts -> v2Toast.
 */
interface V2DocumentUploadProps {
  kbId: string;
  onUploadComplete: () => void;
}

export function V2DocumentUpload({
  kbId,
  onUploadComplete,
}: V2DocumentUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  const validateAndSetFiles = (files: File[]) => {
    // Validate file types - more lenient for mobile compatibility
    const allowedExtensions = [
      ".pdf",
      ".doc",
      ".docx",
      ".txt",
      ".md",
      ".csv",
      ".xls",
      ".xlsx",
    ];

    const invalidFiles = files.filter((file) => {
      const extension = "." + file.name.split(".").pop()?.toLowerCase();
      // Primarily validate by extension (more reliable on mobile)
      if (allowedExtensions.includes(extension)) {
        return false;
      }

      // Fallback: Check MIME type for desktop browsers
      const allowedTypes = [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/msword",
        "text/plain",
        "text/markdown",
        "text/csv",
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ];

      return !allowedTypes.includes(file.type);
    });

    if (invalidFiles.length > 0) {
      const fileList = invalidFiles.map((f) => f.name).join(", ");
      v2Toast.error({
        title: `These file types aren't supported: ${fileList}. Please upload PDF, Word, Excel, or text files only.`,
      });
      return;
    }

    console.log(
      "📁 Files selected for upload:",
      files.map((f) => ({
        name: f.name,
        type: f.type,
        size: `${(f.size / 1024 / 1024).toFixed(2)}MB`,
      })),
    );

    setSelectedFiles(files);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    validateAndSetFiles(files);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    validateAndSetFiles(files);
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) {
      v2Toast.error({ title: "Please select files to upload" });
      return;
    }

    // Validate file sizes - PDFs have stricter limits due to processing constraints
    const maxPdfSize = 10 * 1024 * 1024; // 10MB for PDFs
    const maxOtherSize = 200 * 1024 * 1024; // 200MB for other files

    for (const file of selectedFiles) {
      const fileExtension = file.name.split(".").pop()?.toLowerCase();
      const isPdf = fileExtension === "pdf" || file.type === "application/pdf";
      const maxSize = isPdf ? maxPdfSize : maxOtherSize;
      const maxSizeLabel = isPdf ? "10MB" : "200MB";

      if (file.size > maxSize) {
        const fileSizeMB = (file.size / 1024 / 1024).toFixed(2);
        if (isPdf) {
          v2Toast.error({
            title: `PDF "${file.name}" is too large (${fileSizeMB}MB). Maximum PDF size is 10MB due to processing limits. Try compressing it or splitting into smaller documents.`,
          });
        } else {
          v2Toast.error({
            title: `"${file.name}" is too large (${fileSizeMB}MB). Maximum file size is ${maxSizeLabel}. Try compressing the file or splitting it into smaller parts.`,
          });
        }
        return;
      }
    }

    setUploading(true);
    setProgress(0);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        v2Toast.error({
          title:
            "You need to be logged in to upload files. Please sign in and try again.",
        });
        setUploading(false);
        return;
      }

      // Check total storage usage (5GB limit)
      const { data: docs, error: docsError } = await supabase
        .from("knowledge_base_documents")
        .select("file_size")
        .eq("kb_id", kbId);

      if (docsError) {
        v2Toast.error({
          title:
            "We couldn't check your storage space. Please try again in a moment.",
        });
        throw docsError;
      }

      const currentUsage =
        docs?.reduce((sum, doc) => sum + (doc.file_size || 0), 0) || 0;
      const newFilesSize = selectedFiles.reduce(
        (sum, file) => sum + file.size,
        0,
      );
      const totalUsage = currentUsage + newFilesSize;
      const maxTotalStorage = 5 * 1024 * 1024 * 1024; // 5GB in bytes

      if (totalUsage > maxTotalStorage) {
        const remainingGB = (
          (maxTotalStorage - currentUsage) /
          1024 /
          1024 /
          1024
        ).toFixed(2);
        const neededGB = (newFilesSize / 1024 / 1024 / 1024).toFixed(2);
        v2Toast.error({
          title: `These files need ${neededGB}GB of space, but you only have ${remainingGB}GB available in this knowledge base. Try uploading fewer or smaller files.`,
        });
        return;
      }

      const totalFiles = selectedFiles.length;
      let completed = 0;
      const uploadedDocIds: string[] = [];

      for (const file of selectedFiles) {
        try {
          console.log(
            `⬆️ Uploading file: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB, type: ${file.type})`,
          );

          // Determine content type - some browsers don't set MIME for .md, .csv, etc.
          const fileExtension = file.name.split(".").pop()?.toLowerCase();
          const mimeOverrides: Record<string, string> = {
            md: "text/markdown",
            txt: "text/plain",
            csv: "text/csv",
          };
          const contentType =
            mimeOverrides[fileExtension || ""] ||
            file.type ||
            "application/octet-stream";

          // Upload to storage - sanitize file name to prevent storage errors
          const sanitizedName = file.name
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "") // Remove accents
            .replace(/[–—]/g, "-") // Replace em/en dashes with hyphens
            .replace(/[^\w\s.-]/g, "") // Remove special chars except dots, hyphens, spaces
            .replace(/\s+/g, "_") // Replace spaces with underscores
            .toLowerCase();
          const fileName = `${kbId}/${Date.now()}-${sanitizedName}`;
          const { error: uploadError } = await supabase.storage
            .from("knowledge-base-docs")
            .upload(fileName, file, { contentType });

          if (uploadError) {
            console.error(`❌ Upload failed for ${file.name}:`, uploadError);
            if (uploadError.message.includes("storage")) {
              v2Toast.error({
                title: `Couldn't save "${file.name}" to storage. Your storage bucket might be full or unavailable.`,
              });
            } else if (uploadError.message.includes("permission")) {
              v2Toast.error({
                title: `You don't have permission to upload "${file.name}". Contact your administrator.`,
              });
            } else {
              v2Toast.error({
                title: `Couldn't upload "${file.name}". ${uploadError.message}`,
              });
            }
            continue;
          }

          console.log(`✅ File uploaded to storage: ${fileName}`);

          // Create document record
          const { data: doc, error: docError } = await supabase
            .from("knowledge_base_documents")
            .insert({
              kb_id: kbId,
              title: file.name,
              file_name: file.name,
              file_path: fileName,
              file_size: file.size,
              mime_type: contentType,
              status: "processing",
              content: "",
            })
            .select()
            .single();

          if (docError) {
            console.error(
              `❌ Failed to create document record for ${file.name}:`,
              docError,
            );
            v2Toast.error({
              title: `Uploaded "${file.name}" but couldn't save it to the database. Please try again.`,
            });
            continue;
          }

          console.log(`📄 Document record created: ${doc.id}`);
          uploadedDocIds.push(doc.id);

          // Process document in background
          const { error: invokeError } = await supabase.functions.invoke(
            "process-kb-document",
            {
              body: {
                documentId: doc.id,
                kbId: kbId,
                filePath: fileName,
              },
            },
          );

          if (invokeError) {
            console.error(
              `❌ Failed to invoke processing for ${file.name}:`,
              invokeError,
            );
            v2Toast.error({
              title: `"${file.name}" was uploaded but processing couldn't start. The file might not be searchable yet.`,
            });
          } else {
            console.log(`🔄 Processing started for: ${file.name}`);
          }

          completed++;
          setProgress((completed / totalFiles) * 100);
        } catch (error) {
          console.error(`❌ Error uploading ${file.name}:`, error);
          v2Toast.error({
            title: `Something went wrong with "${file.name}": ${(error as Error).message}`,
          });
        }
      }

      if (completed > 0) {
        v2Toast.success({
          title: `${completed} file(s) uploaded successfully! They're being processed and will be searchable soon.`,
        });

        // Poll for processing errors
        if (uploadedDocIds.length > 0) {
          setTimeout(async () => {
            const { data: failedDocs } = await supabase
              .from("knowledge_base_documents")
              .select("id, file_name, status, error_message")
              .in("id", uploadedDocIds)
              .eq("status", "failed");

            if (failedDocs && failedDocs.length > 0) {
              failedDocs.forEach((doc) => {
                let errorMsg = `"${doc.file_name}" couldn't be processed`;
                if (doc.error_message) {
                  if (doc.error_message.includes("OpenAI API key")) {
                    errorMsg +=
                      ": The OpenAI API key isn't configured. Contact your administrator.";
                  } else if (doc.error_message.includes("extract")) {
                    errorMsg += `: We couldn't read the file content. Make sure it's a valid ${doc.file_name?.split(".").pop()?.toUpperCase()} file.`;
                  } else if (doc.error_message.includes("chunks")) {
                    errorMsg +=
                      ": We couldn't break the content into searchable pieces. Try a smaller file.";
                  } else if (doc.error_message.includes("storage")) {
                    errorMsg +=
                      ": We couldn't download the file from storage. Try uploading again.";
                  } else {
                    errorMsg += `: ${doc.error_message}`;
                  }
                }
                v2Toast.error({ title: errorMsg, duration: 10000 });
              });
            }
          }, 5000); // Check after 5 seconds
        }
      } else {
        v2Toast.error({
          title: "No files were uploaded successfully. Please try again.",
        });
      }

      setSelectedFiles([]);
      onUploadComplete();
    } catch (error) {
      console.error("Error uploading documents:", error);
      v2Toast.error({
        title: `Upload failed: ${(error as Error).message || "Please check your connection and try again."}`,
      });
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={`rounded-md border-2 border-dashed p-6 text-center transition-colors ${
          isDragging ? "border-primary bg-primary/5" : "border-border"
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          type="file"
          id="v2-kb-file-upload"
          className="hidden"
          multiple
          accept=".pdf,.doc,.docx,.txt,.md,.csv,.xls,.xlsx"
          onChange={handleFileSelect}
          disabled={uploading}
          capture={undefined}
          aria-label="Upload documents to knowledge base"
        />
        <label htmlFor="v2-kb-file-upload" className="cursor-pointer">
          <Upload
            className="mx-auto mb-4 h-12 w-12 text-muted-foreground"
            aria-hidden
          />
          <p className="mb-2 text-sm text-muted-foreground">
            Click to upload or drag and drop
          </p>
          <p className="text-xs text-muted-foreground">
            PDF (max 10MB), DOC, DOCX, TXT, MD, CSV, XLS, XLSX (max 200MB)
          </p>
          <p className="mt-2 text-xs italic text-muted-foreground">
            If you run into difficulty uploading files, transfer data to a txt
            file and try uploading again
          </p>
        </label>
      </div>

      {selectedFiles.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">
              {selectedFiles.length} file(s) selected
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSelectedFiles([])}
              disabled={uploading}
              aria-label="Clear selected files"
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
          {selectedFiles.map((file, index) => (
            <div
              key={index}
              className="flex items-center gap-2 rounded bg-secondary/50 p-2 text-sm"
            >
              <FileIcon className="h-4 w-4" aria-hidden />
              <span className="flex-1 truncate">{file.name}</span>
              <span className="text-muted-foreground">
                {(file.size / 1024 / 1024).toFixed(2)} MB
              </span>
            </div>
          ))}
        </div>
      )}

      {uploading && (
        <div className="space-y-2">
          <Progress value={progress} />
          <p className="text-center text-sm text-muted-foreground">
            Uploading and processing documents...
          </p>
        </div>
      )}

      <Button
        onClick={handleUpload}
        disabled={uploading || selectedFiles.length === 0}
        className="w-full"
      >
        {uploading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />
            Uploading...
          </>
        ) : (
          <>
            <Upload className="mr-2 h-4 w-4" aria-hidden />
            Upload Documents
          </>
        )}
      </Button>
    </div>
  );
}
