import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface VoiceRecorderProps {
  onTranscription: (text: string) => void;
}

// Common Whisper hallucinations on silent / very-short audio.
// These are well-documented OpenAI Whisper false positives.
const WHISPER_HALLUCINATIONS = new Set([
  "you",
  "you.",
  "thanks for watching!",
  "thanks for watching.",
  "thank you.",
  "thank you for watching.",
  "bye.",
  ".",
  "...",
  "[music]",
  "[silence]",
]);

const getTranscriptionErrorMessage = async (error: unknown) => {
  const context = (error as { context?: Response })?.context;
  if (context) {
    try {
      const body = await context.clone().json();
      if (typeof body?.error === "string") return body.error;
    } catch {
      // Fall back to the generic error below.
    }
  }

  return error instanceof Error ? error.message : "Failed to transcribe audio";
};

export const VoiceRecorder = ({ onTranscription }: VoiceRecorderProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      startTimeRef.current = Date.now();

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const durationMs = Date.now() - startTimeRef.current;
        const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });

        // Stop tracks first so the mic indicator clears
        stream.getTracks().forEach((track) => track.stop());

        // Reject obviously-empty captures BEFORE we hit Whisper.
        // Whisper hallucinates "you" / "Thanks for watching" on sub-second audio.
        if (durationMs < 1500 || audioBlob.size < 6000) {
          toast.error("Hold the mic and speak for at least 2 seconds before stopping.");
          return;
        }

        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      toast.success("Recording — speak for a few seconds, then press stop.");
    } catch (error) {
      console.error("Error accessing microphone:", error);
      toast.error("Could not access microphone. Check browser permissions.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    setIsTranscribing(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);

      const base64Audio = await new Promise<string>((resolve, reject) => {
        reader.onloadend = () => {
          const base64 = reader.result as string;
          resolve(base64.split(",")[1]);
        };
        reader.onerror = reject;
      });

      const { data, error } = await supabase.functions.invoke("transcribe-audio", {
        body: { audio: base64Audio, mimeType: "audio/webm" },
      });

      if (error) throw error;

      const rawText = (data?.text ?? "").trim();
      const normalized = rawText.toLowerCase();

      if (!rawText || WHISPER_HALLUCINATIONS.has(normalized)) {
        toast.error("Didn't catch that — try again, speak for 2+ seconds close to the mic.");
        return;
      }

      onTranscription(rawText);
      toast.success("Transcription complete");
    } catch (error) {
      console.error("Error transcribing audio:", error);
      toast.error(await getTranscriptionErrorMessage(error));
    } finally {
      setIsTranscribing(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={isRecording ? stopRecording : startRecording}
      disabled={isTranscribing}
      className={isRecording ? "text-red-500 hover:text-red-600 hover:bg-red-500/10" : ""}
      title={isRecording ? "Stop recording" : "Start voice input"}
    >
      {isTranscribing ? (
        <Loader2 className="h-5 w-5 animate-spin" />
      ) : isRecording ? (
        <Square className="h-5 w-5 fill-current" />
      ) : (
        <Mic className="h-5 w-5" />
      )}
    </Button>
  );
};
