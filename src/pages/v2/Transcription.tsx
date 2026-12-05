import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Link } from "react-router";
import { cn } from "@/lib/utils";
import { ArrowLeft, Mic, Moon, Sun, Lock, Loader2 } from "lucide-react";
import { SourceCard } from "@/components/v2/transcription/SourceCard";
import { TranscriptCard } from "@/components/v2/transcription/TranscriptCard";
import { TranslationCard } from "@/components/v2/transcription/TranslationCard";
import {
  MAX_BULK_FILES,
  MAX_FILE_BYTES,
  type FileQueueItem,
  type FormatMode,
  type SourceTab,
} from "@/components/v2/transcription/types";

import "@fontsource/outfit";
import "@fontsource/geist-mono";
import "@/styles/v2-theme.css";

export default function Transcription() {
  const { toast } = useToast();
  const { data: profile, isLoading: profileLoading } = useUserProfile();

  // Theme (shared with the rest of v2 via the `v2_dark` localStorage key).
  const [isDark, setIsDark] = useState(
    () => localStorage.getItem("v2_dark") === "true",
  );
  useEffect(() => {
    localStorage.setItem("v2_dark", String(isDark));
  }, [isDark]);

  // Release the microphone if the user leaves the page mid-recording.
  useEffect(() => {
    return () => {
      try {
        if (
          mediaRecorderRef.current &&
          mediaRecorderRef.current.state !== "inactive"
        ) {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore teardown errors
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const [activeTab, setActiveTab] = useState<SourceTab>("upload");
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<FileQueueItem[]>([]);
  const [transcription, setTranscription] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [targetLanguage, setTargetLanguage] = useState("Spanish");
  const [isLoading, setIsLoading] = useState(false);
  const [formatMode, setFormatMode] = useState<FormatMode>("light");
  const [isTranslating, setIsTranslating] = useState(false);
  const [isRecording, setIsRecording] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const lastMimeType = useRef<string>("audio/webm");
  const lastFileName = useRef<string>("audio.webm");

  // ---- Transcription core (unchanged behavior from the v1 tool) ----
  const transcribeOne = async (
    base64Audio: string,
    mimeType: string,
    fileName: string,
  ): Promise<string> => {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Transcription timeout")), 3600000),
    );
    const transcriptionPromise = supabase.functions.invoke("transcribe-audio", {
      body: { audio: base64Audio, mimeType, fileName, formatMode },
    });
    const { data, error } = (await Promise.race([
      transcriptionPromise,
      timeoutPromise,
    ])) as any;
    if (error) throw error;
    if (!data || typeof data.text !== "string")
      throw new Error("No transcription returned");
    if (data.text.trim().length === 0) {
      return "(No speech detected — this may be an instrumental track or the audio quality is too low for transcription.)";
    }
    return data.text;
  };

  const transcribeAudio = async (base64Audio: string) => {
    try {
      const text = await transcribeOne(
        base64Audio,
        lastMimeType.current,
        lastFileName.current,
      );
      setTranscription(text);
      toast({ title: "Transcription complete" });
    } catch (error: any) {
      console.error("Transcription error:", error);
      if (error.message === "Transcription timeout") {
        toast({
          title: "Transcription timed out",
          description:
            "Exceeded the 60-minute limit. Please use a shorter audio file.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Transcription failed",
          description: "Please try again or use a shorter file.",
          variant: "destructive",
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleUrlTranscription = async () => {
    if (!url) {
      toast({ title: "Please enter a URL", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      lastMimeType.current = blob.type || "audio/mpeg";
      lastFileName.current =
        url.split("/").pop()?.split("?")[0] || "audio.mp3";

      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Audio = (reader.result as string).split(",")[1];
        await transcribeAudio(base64Audio);
      };
      reader.readAsDataURL(blob);
    } catch (error) {
      console.error("Error transcribing URL:", error);
      toast({
        title: "Failed to transcribe audio from URL",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleFileTranscription = async () => {
    if (files.length === 0) {
      toast({ title: "Please select at least one file", variant: "destructive" });
      return;
    }

    const oversized = files.filter((f) => f.file.size > MAX_FILE_BYTES);
    if (oversized.length > 0) {
      toast({
        title: `${oversized.length} file(s) exceed the 25MB limit`,
        description: "Oversized files will be skipped.",
        variant: "destructive",
      });
    }

    setIsLoading(true);
    setTranscription("");
    const results: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      if (item.file.size > MAX_FILE_BYTES) {
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: "error", error: "Exceeds 25MB" } : f,
          ),
        );
        continue;
      }

      setFiles((prev) =>
        prev.map((f, idx) =>
          idx === i ? { ...f, status: "transcribing" } : f,
        ),
      );

      try {
        const base64Audio = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () =>
            resolve((reader.result as string).split(",")[1]);
          reader.onerror = () => reject(new Error("Failed to read file"));
          reader.readAsDataURL(item.file);
        });

        const text = await transcribeOne(
          base64Audio,
          item.file.type || "audio/mpeg",
          item.file.name,
        );
        setFiles((prev) =>
          prev.map((f, idx) => (idx === i ? { ...f, status: "done", text } : f)),
        );

        if (files.length > 1) {
          results.push(`## ${item.file.name}\n\n${text}`);
        } else {
          results.push(text);
        }
        setTranscription(
          files.length > 1 ? results.join("\n\n---\n\n") : results.join(""),
        );
      } catch (err: any) {
        const msg = err?.message || "Failed";
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: "error", error: msg } : f,
          ),
        );
        toast({
          title: `${item.file.name}`,
          description: msg,
          variant: "destructive",
        });
      }
    }

    setIsLoading(false);
    toast({ title: "Batch complete" });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "audio/webm;codecs=opus",
      });

      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });
        lastMimeType.current = "audio/webm";
        lastFileName.current = "recording.webm";
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Audio = (reader.result as string).split(",")[1];
          await transcribeAudio(base64Audio);
        };
        reader.readAsDataURL(audioBlob);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      mediaRecorder.start();
      setIsRecording(true);
      toast({ title: "Recording started" });
    } catch (error) {
      console.error("Error starting recording:", error);
      toast({ title: "Failed to access microphone", variant: "destructive" });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      setIsLoading(true);
      toast({ title: "Recording stopped, transcribing…" });
    }
  };

  const handleToggleRecord = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  // ---- Output helpers ----
  const copyToClipboard = () => {
    navigator.clipboard.writeText(transcription);
    toast({ title: "Copied to clipboard" });
  };

  const downloadTranscription = () => {
    const blob = new Blob([transcription], { type: "text/plain" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = "transcription.txt";
    a.click();
    URL.revokeObjectURL(objectUrl);
    toast({ title: "Downloaded transcription" });
  };

  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `Copied ${label}` });
  };

  const handleFilesSelected = (picked: File[]) => {
    if (picked.length > MAX_BULK_FILES) {
      toast({
        title: `Max ${MAX_BULK_FILES} files at once`,
        description: `Only the first ${MAX_BULK_FILES} will be queued.`,
        variant: "destructive",
      });
    }
    setFiles(
      picked
        .slice(0, MAX_BULK_FILES)
        .map((f) => ({ file: f, status: "pending" as const })),
    );
  };

  const handleRemoveFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // ---- Translation (unchanged behavior from the v1 tool) ----
  const handleTranslation = async () => {
    if (!transcription) {
      toast({ title: "No text to translate", variant: "destructive" });
      return;
    }

    setIsTranslating(true);
    try {
      const { data, error } = await supabase.functions.invoke("translate-text", {
        body: { text: transcription, targetLanguage },
      });

      if (error) throw error;

      if (data.error) {
        if (data.error.includes("Rate limit")) {
          toast({
            title: "Translation rate limit exceeded",
            description: "Please try again later.",
            variant: "destructive",
          });
        } else if (data.error.includes("Payment required")) {
          toast({
            title: "Translation service unavailable",
            description: "Please contact support.",
            variant: "destructive",
          });
        } else {
          toast({ title: data.error, variant: "destructive" });
        }
        return;
      }

      setTranslatedText(data.translatedText);
      toast({ title: "Translation complete" });
    } catch (error) {
      console.error("Translation error:", error);
      toast({ title: "Failed to translate text", variant: "destructive" });
    } finally {
      setIsTranslating(false);
    }
  };

  const copyTranslation = () => {
    navigator.clipboard.writeText(translatedText);
    toast({ title: "Translation copied to clipboard" });
  };

  const downloadTranslation = () => {
    const blob = new Blob([translatedText], { type: "text/plain" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = `translation-${targetLanguage.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(objectUrl);
    toast({ title: "Downloaded translation" });
  };

  const entitled = !!(
    profile?.is_elite ||
    profile?.is_beast ||
    profile?.is_admin
  );

  return (
    <div
      className={cn(
        "v2-theme flex min-h-[100dvh] flex-col bg-background font-sans text-foreground antialiased selection:bg-primary/20",
        isDark && "dark",
      )}
    >
      <header className="sticky top-0 z-30 border-b border-border/50 bg-background/80 px-4 py-4 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Link to="/v2/tools" aria-label="Back to Tools">
              <ArrowLeft />
              <span className="hidden sm:inline">Back to Tools</span>
            </Link>
          </Button>
          <div className="h-6 w-px bg-border/60" aria-hidden="true" />
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary shadow-sm">
              <Mic className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-[26px] leading-tight text-foreground">
                Transcription
              </h1>
              <p className="text-xs font-medium text-muted-foreground">
                Turn audio &amp; video into text
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsDark((d) => !d)}
            className="ml-auto shrink-0 text-muted-foreground hover:text-foreground"
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
          >
            {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6">
        {profileLoading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : !entitled ? (
          <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-dashed border-border/70 bg-muted/20 px-6 py-20 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="mt-5 text-lg font-semibold text-foreground">
              Elite &amp; Beast feature
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Audio Transcription is available for Elite and Beast members.
              Upgrade your membership to unlock it.
            </p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
            <div className="lg:sticky lg:top-28 lg:col-span-5">
              <SourceCard
                isDark={isDark}
                activeTab={activeTab}
                onTabChange={setActiveTab}
                formatMode={formatMode}
                onFormatModeChange={setFormatMode}
                url={url}
                onUrlChange={setUrl}
                files={files}
                onFilesSelected={handleFilesSelected}
                onRemoveFile={handleRemoveFile}
                onCopyText={handleCopyText}
                isLoading={isLoading}
                isRecording={isRecording}
                onTranscribeUrl={handleUrlTranscription}
                onTranscribeFiles={handleFileTranscription}
                onToggleRecord={handleToggleRecord}
              />
            </div>

            <div className="space-y-6 lg:col-span-7">
              <TranscriptCard
                transcription={transcription}
                onTranscriptionChange={setTranscription}
                isLoading={isLoading}
                onCopy={copyToClipboard}
                onDownload={downloadTranscription}
              />
              {transcription && (
                <TranslationCard
                  isDark={isDark}
                  targetLanguage={targetLanguage}
                  onTargetLanguageChange={setTargetLanguage}
                  translatedText={translatedText}
                  onTranslatedTextChange={setTranslatedText}
                  isTranslating={isTranslating}
                  onTranslate={handleTranslation}
                  onCopy={copyTranslation}
                  onDownload={downloadTranslation}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
