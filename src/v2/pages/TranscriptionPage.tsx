/**
 * @file Transcription tool page: audio input, transcript, translation, and saved list.
 * @layer pages
 *
 * Allowed imports: @/v2/*, @/shared/*, ./siblings, npm packages.
 * Forbidden: any v1 path (@/pages, @/components, @/hooks, @/contexts,
 * @/integrations, @/lib, @/utils, ...) and parent-relative ("../") imports.
 * Contract: src/v2/ARCHITECTURE.md
 *
 * Composition root for the Transcription feature. Owns all request lifecycle
 * state (mutations + query), local recording/file-queue state (browser APIs),
 * and orchestrates the presentational components below it.
 *
 * Auth is enforced by the route's RequireAuth wrapper. The Elite/Beast gate is
 * enforced server-side by the edge function and surfaced here as an ApiError.
 */
import { MicrophoneIcon } from "@heroicons/react/24/outline";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { ApiError } from "@/v2/api/errors";
import { notify } from "@/v2/components/notifications/notify";
import { SavedList } from "@/v2/features/transcription/SavedList";
import { SourceCard } from "@/v2/features/transcription/SourceCard";
import { TranscriptCard } from "@/v2/features/transcription/TranscriptCard";
import { TranslationCard } from "@/v2/features/transcription/TranslationCard";
import type {
  FileQueueItem,
  FormatMode,
  SourceTab,
} from "@/v2/features/transcription/types";
import { MAX_BULK_FILES, MAX_FILE_BYTES } from "@/v2/features/transcription/types";
import {
  useDeleteTranscription,
  useSaveTranscription,
  useTranscribeAudio,
  useTranscriptions,
  useTranslateText,
} from "@/v2/features/transcription/useTranscription";
import { useAuth } from "@/shared/auth";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Converts a File to base-64 (no data-URL prefix). */
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("FileReader did not return a string"));
        return;
      }
      const base64 = result.split(",")[1];
      if (base64 === undefined) {
        reject(new Error("Could not extract base64 data from file"));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => { reject(new Error("Failed to read file")); };
    reader.readAsDataURL(file);
  });
}

/** Derives a display title from the source: file name, URL basename, or "Recording". */
function deriveTitle(source: string): string {
  if (source === "record") return "Recording";
  const basename = source.split("/").pop()?.split("?")[0];
  return basename !== undefined && basename !== "" ? basename : source;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

/** Renders the Transcription tool (source input + output + saved list). */
export function TranscriptionPage(): ReactElement {
  const { user } = useAuth();

  // -- Mutations & queries --
  const transcribeMutation = useTranscribeAudio();
  const translateMutation = useTranslateText();
  const saveMutation = useSaveTranscription();
  const deleteMutation = useDeleteTranscription(user?.id);
  const savedQuery = useTranscriptions(user?.id);

  // -- Local output state --
  const [transcription, setTranscription] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [currentTitle, setCurrentTitle] = useState("");

  // -- Local source state --
  const [activeTab, setActiveTab] = useState<SourceTab>("upload");
  const [url, setUrl] = useState("");
  const [files, setFiles] = useState<FileQueueItem[]>([]);
  const [formatMode, setFormatMode] = useState<FormatMode>("smart");
  const [targetLanguage, setTargetLanguage] = useState("Spanish");

  // -- Recording state --
  const [isRecording, setIsRecording] = useState(false);
  const [isBatchRunning, setIsBatchRunning] = useState(false);

  // Refs for MediaRecorder (mutable, not reactive)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  // Release the microphone when the component unmounts mid-recording
  useEffect(() => {
    return () => {
      try {
        if (
          mediaRecorderRef.current !== null &&
          mediaRecorderRef.current.state !== "inactive"
        ) {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore teardown errors
      }
      streamRef.current?.getTracks().forEach((t) => { t.stop(); });
      streamRef.current = null;
    };
  }, []);

  // -- Derived loading flags --
  const isTranscribing = transcribeMutation.isPending || isBatchRunning;
  const isTranslating = translateMutation.isPending;

  // ---------------------------------------------------------------------------
  // Transcription handlers
  // ---------------------------------------------------------------------------

  /**
   * Transcribes a single base-64 audio blob and updates the transcript state.
   * Used internally by all three source paths (upload, URL, record).
   */
  async function runTranscribeOne(
    audio: string,
    mimeType: string,
    fileName: string,
  ): Promise<string> {
    return transcribeMutation.mutateAsync({ audio, mimeType, fileName, formatMode });
  }

  /** Handles the URL source tab: fetches the audio, converts to base-64, transcribes. */
  async function handleUrlTranscription(): Promise<void> {
    if (!url) {
      notify.warning("Please enter a URL");
      return;
    }
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const mimeType = blob.type || "audio/mpeg";
      const fileName = url.split("/").pop()?.split("?")[0] ?? "audio.mp3";
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const result = reader.result;
          if (typeof result !== "string") {
            reject(new Error("Failed to read URL audio"));
            return;
          }
          const b64 = result.split(",")[1];
          if (b64 === undefined) {
            reject(new Error("Could not extract base64 data"));
            return;
          }
          resolve(b64);
        };
        reader.onerror = () => { reject(new Error("Failed to read URL audio")); };
        reader.readAsDataURL(blob);
      });
      const text = await runTranscribeOne(base64, mimeType, fileName);
      setTranscription(text);
      setCurrentTitle(deriveTitle(url));
      notify.success("Transcription complete");
    } catch (err) {
      const message =
        err instanceof ApiError ? err.message : "Failed to transcribe audio from URL.";
      notify.danger("Transcription failed", { description: message });
    }
  }

  /** Handles the upload tab: processes each queued file sequentially. */
  async function handleFileTranscription(): Promise<void> {
    if (files.length === 0) {
      notify.warning("Please select at least one file");
      return;
    }

    const oversized = files.filter((f) => f.file.size > MAX_FILE_BYTES);
    if (oversized.length > 0) {
      notify.warning(`${String(oversized.length)} file(s) exceed 25 MB and will be skipped`);
    }

    setIsBatchRunning(true);
    setTranscription("");

    const results: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const item = files[i];
      if (item === undefined) continue;

      if (item.file.size > MAX_FILE_BYTES) {
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: "error" as const, error: "Exceeds 25 MB" } : f,
          ),
        );
        continue;
      }

      setFiles((prev) =>
        prev.map((f, idx) => (idx === i ? { ...f, status: "transcribing" as const } : f)),
      );

      try {
        const base64 = await fileToBase64(item.file);
        const text = await runTranscribeOne(
          base64,
          item.file.type || "audio/mpeg",
          item.file.name,
        );
        setFiles((prev) =>
          prev.map((f, idx) => (idx === i ? { ...f, status: "done" as const, text } : f)),
        );
        if (files.length > 1) {
          results.push(`## ${item.file.name}\n\n${text}`);
        } else {
          results.push(text);
        }
        setTranscription(
          files.length > 1 ? results.join("\n\n---\n\n") : results.join(""),
        );
      } catch (err) {
        const msg =
          err instanceof ApiError ? err.message : err instanceof Error ? err.message : "Failed";
        setFiles((prev) =>
          prev.map((f, idx) =>
            idx === i ? { ...f, status: "error" as const, error: msg } : f,
          ),
        );
        notify.danger(item.file.name, { description: msg });
      }
    }

    const firstFile = files[0];
    if (firstFile !== undefined) {
      setCurrentTitle(deriveTitle(firstFile.file.name));
    }
    setIsBatchRunning(false);
    notify.success("Batch complete");
  }

  // ---------------------------------------------------------------------------
  // Recording handlers
  // ---------------------------------------------------------------------------

  async function startRecording(): Promise<void> {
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
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        stream.getTracks().forEach((t) => { t.stop(); });
        streamRef.current = null;
        try {
          const base64 = await fileToBase64(
            new File([audioBlob], "recording.webm", { type: "audio/webm" }),
          );
          const text = await runTranscribeOne(base64, "audio/webm", "recording.webm");
          setTranscription(text);
          setCurrentTitle("Recording");
          notify.success("Transcription complete");
        } catch (err) {
          const message =
            err instanceof ApiError ? err.message : "Failed to transcribe recording.";
          notify.danger("Transcription failed", { description: message });
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      notify.info("Recording started");
    } catch {
      notify.danger("Failed to access microphone");
    }
  }

  function stopRecording(): void {
    if (mediaRecorderRef.current !== null && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      notify.info("Recording stopped, transcribing…");
    }
  }

  function handleToggleRecord(): void {
    if (isRecording) {
      stopRecording();
    } else {
      void startRecording();
    }
  }

  // ---------------------------------------------------------------------------
  // Output helpers
  // ---------------------------------------------------------------------------

  function copyToClipboard(): void {
    void navigator.clipboard.writeText(transcription);
    notify.success("Copied to clipboard");
  }

  function downloadTranscription(): void {
    const blob = new Blob([transcription], { type: "text/plain" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = "transcription.txt";
    a.click();
    URL.revokeObjectURL(objectUrl);
    notify.success("Downloaded transcription");
  }

  function handleCopyText(text: string, label: string): void {
    void navigator.clipboard.writeText(text);
    notify.success(`Copied ${label}`);
  }

  function handleFilesSelected(picked: File[]): void {
    if (picked.length > MAX_BULK_FILES) {
      notify.warning(`Max ${String(MAX_BULK_FILES)} files at once — only the first ${String(MAX_BULK_FILES)} queued`);
    }
    setFiles(
      picked
        .slice(0, MAX_BULK_FILES)
        .map((f) => ({ file: f, status: "pending" as const })),
    );
  }

  function handleRemoveFile(index: number): void {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }

  // ---------------------------------------------------------------------------
  // Translation helpers
  // ---------------------------------------------------------------------------

  async function handleTranslation(): Promise<void> {
    if (!transcription) {
      notify.warning("No text to translate");
      return;
    }
    try {
      const translated = await translateMutation.mutateAsync({
        text: transcription,
        targetLanguage,
      });
      setTranslatedText(translated);
      notify.success("Translation complete");
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to translate text.";
      notify.danger("Translation failed", { description: message });
    }
  }

  function copyTranslation(): void {
    void navigator.clipboard.writeText(translatedText);
    notify.success("Translation copied to clipboard");
  }

  function downloadTranslation(): void {
    const blob = new Blob([translatedText], { type: "text/plain" });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = `translation-${targetLanguage.toLowerCase()}.txt`;
    a.click();
    URL.revokeObjectURL(objectUrl);
    notify.success("Downloaded translation");
  }

  // ---------------------------------------------------------------------------
  // Persistence helpers
  // ---------------------------------------------------------------------------

  function handleSave(): void {
    if (!transcription || user === null) return;
    saveMutation.mutate(
      {
        userId: user.id,
        title: currentTitle || "Transcription",
        transcript: transcription,
        translatedText: translatedText || undefined,
        targetLanguage: translatedText ? targetLanguage : undefined,
        formatMode,
      },
      {
        onSuccess: () => notify.success("Transcription saved"),
        onError: (err) => {
          const message = err instanceof ApiError ? err.message : "Failed to save.";
          notify.danger("Save failed", { description: message });
        },
      },
    );
  }

  const [deletingId, setDeletingId] = useState<string | null>(null);

  function handleDelete(id: string): void {
    setDeletingId(id);
    deleteMutation.mutate(id, {
      onSuccess: () => {
        notify.success("Transcription deleted");
        setDeletingId(null);
      },
      onError: (err) => {
        const message = err instanceof ApiError ? err.message : "Failed to delete.";
        notify.danger("Delete failed", { description: message });
        setDeletingId(null);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  const savedError =
    savedQuery.isError
      ? savedQuery.error instanceof ApiError
        ? savedQuery.error.message
        : "Failed to load saved transcriptions."
      : null;

  return (
    <section className="flex flex-col gap-6 py-8" aria-labelledby="transcription-heading">
      {/* Page header */}
      <header className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"
        >
          <MicrophoneIcon className="h-6 w-6" />
        </span>
        <div>
          <h1
            id="transcription-heading"
            className="text-2xl font-semibold tracking-tight text-foreground"
          >
            Transcription
          </h1>
          <p className="text-muted-foreground">Turn audio &amp; video into text</p>
        </div>
      </header>

      {/* Main grid: source (left) + outputs (right) */}
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Source card — sticky on large screens */}
        <div className="lg:sticky lg:top-6 lg:col-span-5 lg:self-start">
          <SourceCard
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
            isLoading={isTranscribing}
            isRecording={isRecording}
            onTranscribeUrl={() => void handleUrlTranscription()}
            onTranscribeFiles={() => void handleFileTranscription()}
            onToggleRecord={handleToggleRecord}
          />
        </div>

        {/* Outputs column */}
        <div className="space-y-6 lg:col-span-7">
          <TranscriptCard
            transcription={transcription}
            onTranscriptionChange={setTranscription}
            isLoading={isTranscribing}
            onCopy={copyToClipboard}
            onDownload={downloadTranscription}
            onSave={transcription !== "" ? handleSave : undefined}
            isSaving={saveMutation.isPending}
          />

          {transcription !== "" && (
            <TranslationCard
              targetLanguage={targetLanguage}
              onTargetLanguageChange={setTargetLanguage}
              translatedText={translatedText}
              onTranslatedTextChange={setTranslatedText}
              isTranslating={isTranslating}
              onTranslate={() => { void handleTranslation(); }}
              onCopy={copyTranslation}
              onDownload={downloadTranslation}
            />
          )}

          {/* Saved list — only show when the user is signed in */}
          {user !== null && (
            <SavedList
              items={savedQuery.data ?? []}
              isLoading={savedQuery.isLoading}
              error={savedError}
              deletingId={deletingId}
              onDelete={handleDelete}
            />
          )}
        </div>
      </div>
    </section>
  );
}
