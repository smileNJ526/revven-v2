import { useState, useRef, useEffect, useCallback } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Send, X, FileText, Image as ImageIcon, Copy } from "lucide-react";
import { VoiceRecorder } from "./VoiceRecorder";
import { FileUpload, FileUploadRef } from "./FileUpload";
import { ImageUpload } from "./ImageUpload";
import { KBSelector } from "@/components/kb/KBSelector";
import { CharacterLimitModal } from "./CharacterLimitModal";
import { useIsMobile } from "@/hooks/use-mobile";
import { CHAT_MODELS } from "@/types/chat";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// Character limit constants
const MAX_MESSAGE_CHARS = 50000;
const WARNING_THRESHOLD = 0.8; // Show warning at 80% of limit
const DANGER_THRESHOLD = 0.95; // Show danger at 95% of limit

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
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
    const base64 = canvas.toDataURL('image/jpeg', quality);
    const blob = await (await fetch(base64)).blob();
    if (blob.size <= 900 * 1024) {
      return { file: new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }), base64 };
    }
    if (quality > 0.35) quality -= 0.1;
    else scale *= 0.75;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.min(img.width, 1000);
  canvas.height = Math.round(canvas.width * (img.height / img.width));
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  const base64 = canvas.toDataURL('image/jpeg', 0.35);
  const blob = await (await fetch(base64)).blob();
  return { file: new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }), base64 };
}

interface ChatInputProps {
  onSend: (
    message: string, 
    attachments?: Array<{ name: string; text: string; path: string }>,
    images?: Array<{ name: string; base64: string; url: string; path: string }>
  ) => void;
  disabled?: boolean;
  placeholder?: string;
  initialValue?: string | null;
  onInitialValueUsed?: () => void;
  selectedModel: string;
  onModelChange: (model: string) => void;
  selectedKbId?: string | null;
  onKbSelect?: (kbId: string | null) => void;
  tabsElement?: React.ReactNode;
  onCopyChat?: () => void;
  hasMessages?: boolean;
}

export const ChatInput = ({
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
  hasMessages = false
}: ChatInputProps) => {
  const [input, setInput] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<Array<{ name: string; text: string; path: string }>>([]);
  const [attachedImages, setAttachedImages] = useState<Array<{ name: string; base64: string; url: string; path: string }>>([]);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [pastedLargeContent, setPastedLargeContent] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileUploadRef = useRef<FileUploadRef>(null);
  const isMobile = useIsMobile();

  // Handle initial value from props
  useEffect(() => {
    if (initialValue) {
      setInput(initialValue);
      onInitialValueUsed?.();
      // Focus the textarea
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [initialValue, onInitialValueUsed]);

  const handleTranscription = (text: string) => {
    setInput(prev => prev ? `${prev} ${text}` : text);
    textareaRef.current?.focus();
  };

  const handleFileProcessed = (fileInfo: { name: string; text: string; path: string }) => {
    setAttachedFiles(prev => [...prev, fileInfo]);
  };

  const handleImageProcessed = (imageInfo: { name: string; base64: string; url: string; path: string }) => {
    setAttachedImages(prev => [...prev, imageInfo]);
  };

  const removeFile = (index: number) => {
    setAttachedFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeImage = (index: number) => {
    setAttachedImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check character limit before sending
    if (input.length > MAX_MESSAGE_CHARS) {
      setShowLimitModal(true);
      return;
    }
    
    if ((input.trim() || attachedFiles.length > 0 || attachedImages.length > 0) && !disabled) {
      onSend(
        input.trim(), 
        attachedFiles.length > 0 ? attachedFiles : undefined,
        attachedImages.length > 0 ? attachedImages : undefined
      );
      setInput("");
      setAttachedFiles([]);
      setAttachedImages([]);
      setPastedLargeContent(false);
    }
  };

  const handleDocumentUploadFromModal = () => {
    setShowLimitModal(false);
    // Trigger the file upload component
    fileUploadRef.current?.triggerUpload();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  // Handle paste for images and large text detection
  const handlePaste = useCallback(async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    // Check for text paste first
    const textData = e.clipboardData?.getData('text');
    if (textData && textData.length > MAX_MESSAGE_CHARS * 0.5) {
      // Large text paste detected - show guidance
      setPastedLargeContent(true);
      
      if (textData.length > MAX_MESSAGE_CHARS) {
        // Will exceed limit after paste
        setTimeout(() => {
          toast.info(
            "That's a lot of content! Consider using the document upload feature for better results.",
            { duration: 5000 }
          );
        }, 100);
      }
    }

    for (const item of Array.from(items)) {
      if (item.type.startsWith('image/')) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) continue;

        // Validate file size (max 10MB)
        if (file.size > 10 * 1024 * 1024) {
          toast.error("Image must be less than 10MB");
          return;
        }

        try {
          const { file: fileToUpload, base64 } = await compressChatImage(file);

          // Upload to Supabase storage
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            toast.error("You must be logged in to paste images");
            return;
          }

          const timestamp = Date.now();
          const extension = 'jpg';
          const fileName = `${user.id}/${timestamp}-pasted-image.${extension}`;
          
          const { error: uploadError } = await supabase.storage
            .from('chat-images')
            .upload(fileName, fileToUpload, {
              contentType: fileToUpload.type,
              upsert: false
            });

          if (uploadError) {
            console.error('Paste upload error:', uploadError);
            throw new Error(`Upload failed: ${uploadError.message}`);
          }

          // Get public URL
          const { data: { publicUrl } } = supabase.storage
            .from('chat-images')
            .getPublicUrl(fileName);

          setAttachedImages(prev => [...prev, {
            name: `pasted-image-${timestamp}.${extension}`,
            base64,
            url: publicUrl,
            path: fileName
          }]);

          toast.success("Image pasted");
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          console.error('Error pasting image:', errorMessage, error);
          toast.error(`Failed to paste image: ${errorMessage}`);
        }
        break; // Only process first image
      }
    }
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [input]);

  const charCount = input.length;
  
  // Format character count for display
  const formatCharCount = (count: number, max: number) => {
    if (isMobile) {
      const formatK = (n: number) => n >= 1000 ? `${(n / 1000).toFixed(0)}K` : n.toString();
      return `${formatK(count)}/${formatK(max)}`;
    }
    return `${count.toLocaleString()} / ${max.toLocaleString()} characters`;
  };

  return (
    <div className="bg-background p-2 sm:p-4">
      <form onSubmit={handleSubmit} className="max-w-4xl mx-auto">
        {/* Model Selector, Mode Tabs, and KB Selector - Responsive layout */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-1 mb-2 px-1 py-1">
          <div className="flex items-center gap-1">
            <Select value={selectedModel} onValueChange={onModelChange}>
              <SelectTrigger className="h-8 text-xs border-0 bg-muted/60 rounded-sm gap-1.5 px-2 sm:px-3 font-medium text-foreground/70 hover:text-foreground hover:bg-muted transition-colors min-w-0 flex-1 sm:flex-none sm:w-[200px] overflow-hidden" data-testid="select-model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-popover border z-50">
                {CHAT_MODELS.map(model => (
                  <SelectItem key={model.value} value={model.value}>{model.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center gap-0.5 flex-shrink-0">
              {tabsElement}
              {hasMessages && onCopyChat && (
                <button
                  type="button"
                  onClick={onCopyChat}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-sm px-2 h-8 text-xs font-medium transition-colors text-foreground/70 hover:text-foreground hover:bg-muted/60 gap-1"
                  title="Copy Chat"
                  data-testid="button-copy-chat"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Copy</span>
                </button>
              )}
            </div>
          </div>

          {onKbSelect && (
            <KBSelector
              selectedKbId={selectedKbId || null}
              onSelect={onKbSelect}
              compact={false}
              className="w-full sm:w-auto sm:ml-auto"
            />
          )}
        </div>
        {/* Attached Files */}
        {attachedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachedFiles.map((file, index) => (
              <div
                key={index}
                className="flex items-center gap-2 bg-muted px-3 py-1.5 rounded-sm text-sm"
              >
                <FileText className="h-4 w-4" />
                <span className="max-w-[200px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  className="hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Attached Images */}
        {attachedImages.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachedImages.map((image, index) => (
              <div
                key={index}
                className="relative group"
              >
                <img 
                  src={image.base64} 
                  alt={image.name}
                  className="h-20 w-20 object-cover rounded border border-border"
                />
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <X className="h-3 w-3" />
                </button>
                <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs px-1 py-0.5 truncate rounded-b">
                  <ImageIcon className="h-3 w-3 inline mr-1" />
                  {image.name}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Unified input container */}
        <div className="bg-muted/50 rounded-md overflow-hidden">
          {/* Input textarea at top */}
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={placeholder}
            disabled={disabled}
            className={`min-h-[60px] max-h-[120px] resize-none border-0 bg-transparent focus-visible:ring-0 focus-visible:ring-offset-0 ${
              input.length > MAX_MESSAGE_CHARS 
                ? 'text-destructive' 
                : ''
            }`}
            rows={1}
          />
          
          {/* Bottom action bar */}
          <div className="flex items-center justify-between px-3 py-2 bg-muted/50 border-t border-foreground/10">
            {/* Left side - attachment buttons */}
            <div className="flex items-center gap-1">
              <VoiceRecorder onTranscription={handleTranscription} />
              <FileUpload ref={fileUploadRef} onFileProcessed={handleFileProcessed} onImageProcessed={handleImageProcessed} />
              <ImageUpload onImageProcessed={handleImageProcessed} />

            </div>
            
            {/* Right side - character count and send button */}
            <div className="flex items-center gap-2 sm:gap-3">
              <span className={`text-xs transition-colors whitespace-nowrap ${
                input.length > MAX_MESSAGE_CHARS 
                  ? 'text-destructive font-medium' 
                  : input.length > MAX_MESSAGE_CHARS * DANGER_THRESHOLD
                  ? 'text-amber-500 font-medium'
                  : input.length > MAX_MESSAGE_CHARS * WARNING_THRESHOLD
                  ? 'text-amber-400'
                  : 'text-muted-foreground'
              }`}>
                {formatCharCount(input.length, MAX_MESSAGE_CHARS)}
                {input.length > MAX_MESSAGE_CHARS && !isMobile && ' (over limit)'}
              </span>
              
              <Button
                type="submit"
                size="icon"
                disabled={(!input.trim() && attachedFiles.length === 0 && attachedImages.length === 0) || disabled || input.length > MAX_MESSAGE_CHARS}
                className="h-9 w-9"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
        
        {/* Paste tip */}
        {pastedLargeContent && input.length > MAX_MESSAGE_CHARS * 0.5 && (
          <span className="text-xs text-muted-foreground mt-1 block">
            💡 Tip: Large documents work better as attachments
          </span>
        )}
      </form>

      {/* Character Limit Modal */}
      <CharacterLimitModal
        isOpen={showLimitModal}
        onClose={() => setShowLimitModal(false)}
        onUseDocumentUpload={handleDocumentUploadFromModal}
        currentLength={input.length}
        maxLength={MAX_MESSAGE_CHARS}
      />
    </div>
  );
};