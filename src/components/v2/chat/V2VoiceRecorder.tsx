import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mic, Square, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 restyle of src/components/chat/VoiceRecorder.tsx.
 * Behavior parity: hold-to-record mic transcription via `transcribe-audio`.
 * Adds unmount cleanup: stop the recorder + release mic tracks on unmount.
 */
interface V2VoiceRecorderProps {
  onTranscription: (text: string) => void;
}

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

export const V2VoiceRecorder = ({ onTranscription }: V2VoiceRecorderProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startTimeRef = useRef<number>(0);

  // Unmount cleanup: stop any in-flight recording + release mic tracks so the
  // browser mic indicator clears when navigating away mid-record.
  useEffect(() => {
    return () => {
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    };
  }, []);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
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

        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;

        if (durationMs < 1500 || audioBlob.size < 6000) {
          v2Toast.error({ description: "Hold the mic and speak for at least 2 seconds before stopping." });
          return;
        }

        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      v2Toast.success({ description: "Recording — speak for a few seconds, then press stop." });
    } catch (error) {
      console.error("Error accessing microphone:", error);
      v2Toast.error({ description: "Could not access microphone. Check browser permissions." });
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
        v2Toast.error({ description: "Didn't catch that — try again, speak for 2+ seconds close to the mic." });
        return;
      }

      onTranscription(rawText);
      v2Toast.success({ description: "Transcription complete" });
    } catch (error) {
      console.error("Error transcribing audio:", error);
      v2Toast.error({ description: await getTranscriptionErrorMessage(error) });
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
      className={isRecording ? "text-destructive hover:bg-destructive/10 hover:text-destructive" : ""}
      title={isRecording ? "Stop recording" : "Start voice input"}
      aria-label={isRecording ? "Stop recording" : "Start voice input"}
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
