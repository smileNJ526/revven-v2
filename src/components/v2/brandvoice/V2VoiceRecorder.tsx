import { useState, useRef } from "react";
import { Mic, Square, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/chat/VoiceRecorder.tsx.
 *
 * Behavior parity (backend OUT OF SCOPE — edge fn reused verbatim):
 *  - Same getUserMedia -> MediaRecorder(250ms) capture, same start-time guard
 *    (durationMs < 1500 || blob < 6000 rejected before hitting Whisper).
 *  - Same transcribe-audio edge function invoke with base64 audio + audio/webm.
 *  - Same WHISPER_HALLUCINATIONS filter + same error extraction from
 *    error.context response body.
 *  - Same onTranscription(rawText) callback contract.
 * Restyle only: v1 sonner toasts -> v2Toast (per-callsite), raw text-red-500
 * recording state mapped to the destructive semantic token.
 */

interface V2VoiceRecorderProps {
  onTranscription: (text: string) => void;
}

// Common Whisper hallucinations on silent / very-short audio.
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

export function V2VoiceRecorder({ onTranscription }: V2VoiceRecorderProps) {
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

        stream.getTracks().forEach((track) => track.stop());

        if (durationMs < 1500 || audioBlob.size < 6000) {
          v2Toast.error({
            title:
              "Hold the mic and speak for at least 2 seconds before stopping.",
          });
          return;
        }

        await transcribeAudio(audioBlob);
      };

      mediaRecorder.start(250);
      setIsRecording(true);
      v2Toast.success({
        title: "Recording — speak for a few seconds, then press stop.",
      });
    } catch (error) {
      console.error("Error accessing microphone:", error);
      v2Toast.error({
        title: "Could not access microphone. Check browser permissions.",
      });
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

      const { data, error } = await supabase.functions.invoke(
        "transcribe-audio",
        {
          body: { audio: base64Audio, mimeType: "audio/webm" },
        },
      );

      if (error) throw error;

      const rawText = (data?.text ?? "").trim();
      const normalized = rawText.toLowerCase();

      if (!rawText || WHISPER_HALLUCINATIONS.has(normalized)) {
        v2Toast.error({
          title:
            "Didn't catch that — try again, speak for 2+ seconds close to the mic.",
        });
        return;
      }

      onTranscription(rawText);
      v2Toast.success({ title: "Transcription complete" });
    } catch (error) {
      console.error("Error transcribing audio:", error);
      v2Toast.error({ title: await getTranscriptionErrorMessage(error) });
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
      className={cn(
        isRecording && "text-destructive hover:bg-destructive/10",
      )}
      title={isRecording ? "Stop recording" : "Start voice input"}
      aria-label={isRecording ? "Stop recording" : "Start voice input"}
    >
      {isTranscribing ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      ) : isRecording ? (
        <Square className="h-5 w-5 fill-current" aria-hidden />
      ) : (
        <Mic className="h-5 w-5" aria-hidden />
      )}
    </Button>
  );
}
