import { useState, useRef, useEffect } from "react";
import { Mic, Square, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useUserProfile } from "@/hooks/useUserProfile";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 port of src/components/VoiceInput.tsx (used by the v1 Prompter/Dashboard).
 *
 * Behavior parity: same Pro-member gate (is_beast || is_elite), same
 * getUserMedia + MediaRecorder capture, same base64 upload to the
 * `voice-to-text` edge function, same onTranscription callback. Restyle only:
 * sonner toast -> v2Toast; the raw destructive dot uses v2 semantic tokens.
 */

interface V2VoiceInputProps {
  onTranscription: (text: string) => void;
  className?: string;
}

export function V2VoiceInput({ onTranscription, className }: V2VoiceInputProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const { data: profile } = useUserProfile();

  const isProMember = profile?.is_beast || profile?.is_elite;

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && isRecording) {
        mediaRecorderRef.current.stop();
      }
    };
  }, [isRecording]);

  const startRecording = async () => {
    if (!isProMember) {
      v2Toast.error({ title: "Voice input is exclusive to Pro members" });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
        },
      });

      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: "audio/webm",
      });

      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });
        await processAudio(audioBlob);

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      v2Toast.success({ title: "Recording started" });
    } catch (error) {
      console.error("Error starting recording:", error);
      v2Toast.error({ title: "Failed to access microphone" });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const processAudio = async (audioBlob: Blob) => {
    setIsProcessing(true);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);

      await new Promise((resolve, reject) => {
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
      });

      const base64Audio = (reader.result as string).split(",")[1];

      const { data, error } = await supabase.functions.invoke("voice-to-text", {
        body: { audio: base64Audio },
      });

      if (error) {
        console.error("Edge function error:", error);
        throw error;
      }

      if (!data?.text) {
        throw new Error("No transcription received");
      }

      onTranscription(data.text);
      v2Toast.success({ title: "Transcription complete!" });
    } catch (error) {
      console.error("Error processing audio:", error);
      v2Toast.error({ title: "Failed to transcribe audio" });
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isProMember) {
    return null;
  }

  return (
    <div className={className}>
      <Button
        type="button"
        variant={isRecording ? "destructive" : "outline"}
        size="icon"
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isProcessing}
        className="relative"
        aria-label={isRecording ? "Stop voice recording" : "Start voice recording"}
      >
        {isProcessing ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : isRecording ? (
          <>
            <Square className="h-4 w-4" aria-hidden />
            <span className="absolute -right-1 -top-1 h-3 w-3 animate-pulse rounded-full bg-destructive" />
          </>
        ) : (
          <Mic className="h-4 w-4" aria-hidden />
        )}
      </Button>
    </div>
  );
}
