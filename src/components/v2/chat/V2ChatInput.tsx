import { useState, useRef, useEffect, useCallback } from "react";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, X, FileText, Image as ImageIcon, Copy } from "lucide-react";
import { V2VoiceRecorder } from "./V2VoiceRecorder";
import { V2FileUpload, V2FileUploadRef } from "./V2FileUpload";
import { V2ImageUpload } from "./V2ImageUpload";
import { V2KBSelector } from "./V2KBSelector";
import { V2CharacterLimitModal } from "./V2CharacterLimitModal";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useIsMobile } from "@/hooks/use-mobile";
import { CHAT_MODELS } from "@/types/chat";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";
import { useV2Shell } from "@/components/v2/V2Layout";

/**
 * v2 restyle of src/components/chat/ChatInput.tsx.
 * Behavior parity: model Select, KB selector, voice/file/image upload, paste
 * (image + large-text), char limit + modal, copy chat, tabs slot, auto-grow.
 * Amber warning thresholds mapped to semantic tokens; black/white overlay on
 * the image thumbnail mapped to background/foreground tokens.
 */
const MAX_MESSAGE_CHARS = 50000;
const WARNING_THRESHOLD = 0.8;
const DANGER_THRESHOLD = 0.95;

async function compressChatImage(file: File): Promise<{ file: File; base64: string }> {
  const img = new window.Image();
  const url = URL.createObjectURL(file);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
  URL.revokeObjectURL(url);

  let scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  let quality = 0.75;
  for (let attempt = 0; attempt < 10; attempt++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL("image/jpeg", quality);
    const blob = await (await fetch(base64)).blob();
    if (blob.size <= 900 * 1024) {
      return { file: new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }), base64 };
    }
    if (quality > 0.35) quality -= 0.1;
    else scale *= 0.75;
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.min(img.width, 1000);
  canvas.height = Math.round(canvas.width * (img.height / img.width));
  canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
  const base64 = canvas.toDataURL("image/jpeg", 0.35);
  const blob = await (await fetch(base64)).blob();
  return { file: new File([blob], file.name.replace(/\.[^.]+$/, ".jpg"), { type: "image/jpeg" }), base64 };
}

interface V2ChatInputProps {
  onSend: (
    message: string,
    attachments?: Array<{ name: string; text: string; path: string; file?: File }>,
    images?: Array<{ name: string; base64: string; url: string; path: string; file?: File }>,
  ) => void;
  /** Attach images without uploading; the consumer uploads them after send
      (each image then carries its compressed `file`). */
  deferImageUpload?: boolean;
  disabled?: boolean;
  placeholder?: string;
  initialValue?: string | null;
  onInitialValueUsed?: () => void;
  /** When omitted, the model selector dropdown is hidden. */
  selectedModel?: string;
  onModelChange?: (model: string) => void;
  selectedKbId?: string | null;
  onKbSelect?: (kbId: string | null) => void;
  tabsElement?: React.ReactNode;
  onCopyChat?: () => void;
  hasMessages?: boolean;
  /** Floating style: transparent wrapper + elevated, blurred input card
      (for overlaying the input on top of the chat scroll area). */
  floating?: boolean;
}

export const V2ChatInput = ({
  onSend,
  disabled = false,
  placeholder = "Message Revven...",
  initialValue = null,
  onInitialValueUsed,
  selectedModel,
  onModelChange,
  selectedKbId,
  onKbSelect,
  tabsElement,
  onCopyChat,
  hasMessages = false,
  floating = false,
  deferImageUpload = false,
}: V2ChatInputProps) => {
  const { isDark, scale } = useV2Shell();
  const portalClass = cn("v2-theme", isDark && "dark");
  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<Array<{ name: string; text: string; path: string; file?: File }>>([]);
  const [attachedImages, setAttachedImages] = useState<Array<{ name: string; base64: string; url: string; path: string; file?: File }>>([]);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [showImagesModal, setShowImagesModal] = useState(false);
  const [showFilesModal, setShowFilesModal] = useState(false);
  const [pastedLargeContent, setPastedLargeContent] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileUploadRef = useRef<V2FileUploadRef>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    if (initialValue) {
      setInput(initialValue);
      onInitialValueUsed?.();
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [initialValue, onInitialValueUsed]);

  const handleTranscription = (text: string) => {
    setInput((prev) => (prev ? `${prev} ${text}` : text));
    textareaRef.current?.focus();
  };

  const handleFileProcessed = (fileInfo: { name: string; text: string; path: string; file?: File }) => {
    setAttachedFiles((prev) => [...prev, fileInfo]);
  };

  const handleImageProcessed = (imageInfo: { name: string; base64: string; url: string; path: string; file?: File }) => {
    setAttachedImages((prev) => [...prev, imageInfo]);
  };

  const removeFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const removeImage = (index: number) => {
    setAttachedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (input.length > MAX_MESSAGE_CHARS) {
      setShowLimitModal(true);
      return;
    }

    if ((input.trim() || attachedFiles.length > 0 || attachedImages.length > 0) && !disabled) {
      onSend(
        input.trim(),
        attachedFiles.length > 0 ? attachedFiles : undefined,
        attachedImages.length > 0 ? attachedImages : undefined,
      );
      setInput("");
      setAttachedFiles([]);
      setAttachedImages([]);
      setPastedLargeContent(false);
    }
  };

  const handleDocumentUploadFromModal = () => {
    setShowLimitModal(false);
    fileUploadRef.current?.triggerUpload();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const textData = e.clipboardData?.getData("text");
    if (textData && textData.length > MAX_MESSAGE_CHARS * 0.5) {
      setPastedLargeContent(true);

      if (textData.length > MAX_MESSAGE_CHARS) {
        setTimeout(() => {
          v2Toast({
            description: "That's a lot of content! Consider using the document upload feature for better results.",
          });
        }, 100);
      }
    }

    for (const item of Array.from(items)) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;

        if (file.size > 10 * 1024 * 1024) {
          v2Toast.error({ description: "Image must be less than 10MB" });
          return;
        }

        try {
          const { file: fileToUpload, base64 } = await compressChatImage(file);

          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (!user) {
            v2Toast.error({ description: "You must be logged in to paste images" });
            return;
          }

          const timestamp = Date.now();
          const extension = "jpg";
          const fileName = `${user.id}/${timestamp}-pasted-image.${extension}`;

          const { error: uploadError } = await supabase.storage.from("chat-images").upload(fileName, fileToUpload, {
            contentType: fileToUpload.type,
            upsert: false,
          });

          if (uploadError) {
            console.error("Paste upload error:", uploadError);
            throw new Error(`Upload failed: ${uploadError.message}`);
          }

          const {
            data: { publicUrl },
          } = supabase.storage.from("chat-images").getPublicUrl(fileName);

          setAttachedImages((prev) => [
            ...prev,
            {
              name: `pasted-image-${timestamp}.${extension}`,
              base64,
              url: publicUrl,
              path: fileName,
            },
          ]);

          v2Toast.success({ description: "Image pasted" });
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : "Unknown error";
          console.error("Error pasting image:", errorMessage, error);
          v2Toast.error({ description: `Failed to paste image: ${errorMessage}` });
        }
        break;
      }
    }
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  const formatCharCount = (count: number, max: number) => {
    if (isMobile) {
      const formatK = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(0)}K` : n.toString());
      return `${formatK(count)}/${formatK(max)}`;
    }
    return `${count.toLocaleString()} / ${max.toLocaleString()} characters`;
  };

  return (
    <div className={floating ? "bg-transparent p-4 pt-0" : "bg-background p-4"}>
      <form onSubmit={handleSubmit} className="mx-auto max-w-4xl">
        <div className="mb-2 flex flex-col gap-1.5 px-1 py-1 sm:flex-row sm:items-center sm:gap-1">
          <div className="flex items-center gap-1">
            {onModelChange && (
            <Select value={selectedModel} onValueChange={onModelChange}>
              <SelectTrigger
                className="h-8 min-w-0 flex-1 gap-1.5 overflow-hidden rounded-md border border-border bg-card px-2 text-xs font-medium text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground sm:w-[200px] sm:flex-none sm:px-3"
                data-testid="select-model"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent className={cn("z-50", portalClass)} style={{ zoom: scale }}>
                {CHAT_MODELS.map((model) => (
                  <SelectItem key={model.value} value={model.value}>
                    {model.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            )}

            <div className="flex flex-shrink-0 items-center gap-0.5">
              {tabsElement}
              {hasMessages && onCopyChat && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={onCopyChat}
                  className="inline-flex h-8 items-center justify-center gap-1 whitespace-nowrap rounded-sm px-2 text-xs font-medium text-foreground/70 transition-colors hover:bg-muted/60 hover:text-foreground"
                  title="Copy Chat"
                  data-testid="button-copy-chat"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy</span>
                </Button>
              )}
            </div>
          </div>

          {onKbSelect && (
            <V2KBSelector
              selectedKbId={selectedKbId || null}
              onSelect={onKbSelect}
              compact={false}
              className="w-full sm:ml-auto sm:w-auto"
            />
          )}
        </div>

        {(attachedFiles.length > 0 || attachedImages.length > 0) && (
          <div className="mb-2 flex flex-wrap gap-2">
            {attachedFiles.length > 0 && (
              <button
                type="button"
                onClick={() => setShowFilesModal(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                title="View attached files"
                aria-label={`View ${attachedFiles.length} attached file${attachedFiles.length > 1 ? "s" : ""}`}
              >
                <FileText className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {attachedFiles.length}
                </span>
              </button>
            )}
            {attachedImages.length > 0 && (
              <button
                type="button"
                onClick={() => setShowImagesModal(true)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                title="View attached images"
                aria-label={`View ${attachedImages.length} attached image${attachedImages.length > 1 ? "s" : ""}`}
              >
                <ImageIcon className="h-5 w-5" />
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {attachedImages.length}
                </span>
              </button>
            )}
          </div>
        )}

        <div
          className={cn(
            "overflow-hidden border border-border",
            floating
              ? "rounded-xl bg-card shadow-xl"
              : "rounded-lg bg-card shadow-sm",
          )}
        >
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            disabled={disabled}
            aria-label="Message"
            className={`max-h-[120px] min-h-[60px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 ${
              input.length > MAX_MESSAGE_CHARS ? "text-destructive" : ""
            }`}
            rows={1}
          />

          <div
            className={cn(
              "flex items-center justify-between border-t border-border px-3 py-2",
              "bg-card",
            )}
          >
            <div className="flex items-center gap-1">
              <V2VoiceRecorder onTranscription={handleTranscription} />
              <V2FileUpload ref={fileUploadRef} onFileProcessed={handleFileProcessed} onImageProcessed={handleImageProcessed} deferUpload={deferImageUpload} />
              <V2ImageUpload onImageProcessed={handleImageProcessed} deferUpload={deferImageUpload} />
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <span
                className={`whitespace-nowrap text-xs transition-colors ${
                  input.length > MAX_MESSAGE_CHARS
                    ? "font-medium text-destructive"
                    : input.length > MAX_MESSAGE_CHARS * DANGER_THRESHOLD
                      ? "font-medium text-primary"
                      : input.length > MAX_MESSAGE_CHARS * WARNING_THRESHOLD
                        ? "text-primary/70"
                        : "text-muted-foreground"
                }`}
              >
                {formatCharCount(input.length, MAX_MESSAGE_CHARS)}
                {input.length > MAX_MESSAGE_CHARS && !isMobile && " (over limit)"}
              </span>

              <Button
                type="submit"
                size="icon"
                disabled={
                  (!input.trim() && attachedFiles.length === 0 && attachedImages.length === 0) ||
                  disabled ||
                  input.length > MAX_MESSAGE_CHARS
                }
                className="h-9 w-9"
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {pastedLargeContent && input.length > MAX_MESSAGE_CHARS * 0.5 && (
          <span className="mt-1 block text-xs text-muted-foreground">
            💡 Tip: Large documents work better as attachments
          </span>
        )}
      </form>

      <Dialog open={showFilesModal} onOpenChange={setShowFilesModal}>
        <DialogContent className={cn("max-w-lg", portalClass)}>
          <DialogHeader>
            <DialogTitle>
              Attached file{attachedFiles.length > 1 ? "s" : ""} ({attachedFiles.length})
            </DialogTitle>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
            {attachedFiles.map((file, index) => (
              <div
                key={index}
                className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm"
              >
                <FileText className="h-4 w-4 flex-shrink-0" />
                <span className="min-w-0 flex-1 truncate">{file.name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    removeFile(index);
                    if (attachedFiles.length === 1) setShowFilesModal(false);
                  }}
                  className="h-auto w-auto p-0 text-foreground/70 hover:bg-transparent hover:text-destructive"
                  aria-label="Remove file"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showImagesModal} onOpenChange={setShowImagesModal}>
        <DialogContent className={cn("max-w-lg", portalClass)}>
          <DialogHeader>
            <DialogTitle>
              Attached image{attachedImages.length > 1 ? "s" : ""} ({attachedImages.length})
            </DialogTitle>
          </DialogHeader>
          <div className="flex max-h-[60vh] flex-wrap gap-3 overflow-y-auto">
            {attachedImages.map((image, index) => (
              <div key={index} className="group relative">
                <img
                  src={image.base64}
                  alt={image.name}
                  className="h-32 w-32 rounded-lg border border-border object-cover"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    removeImage(index);
                    if (attachedImages.length === 1) setShowImagesModal(false);
                  }}
                  className="absolute -right-2 -top-2 h-auto w-auto rounded-full bg-destructive p-1 text-destructive-foreground hover:bg-destructive"
                  aria-label="Remove image"
                >
                  <X className="h-3 w-3" />
                </Button>
                <div className="absolute bottom-0 left-0 right-0 truncate rounded-b-lg bg-background/80 px-1.5 py-0.5 text-xs text-foreground backdrop-blur-sm">
                  {image.name}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      <V2CharacterLimitModal
        isOpen={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        onUseDocumentUpload={handleDocumentUploadFromModal}
        currentLength={input.length}
        maxLength={MAX_MESSAGE_CHARS}
      />
    </div>
  );
};
