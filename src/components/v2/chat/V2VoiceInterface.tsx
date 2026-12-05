import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { RealtimeVoiceChat } from "@/utils/RealtimeAudio";
import { Mic, Loader2, MessageSquare, Phone, PhoneOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useUserProfile } from "@/hooks/useUserProfile";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkBreaks from "remark-breaks";
import { v2Toast } from "@/components/v2/toast/use-v2-toast";

/**
 * v2 restyle of src/components/chat/VoiceInterface.tsx.
 * Behavior parity: realtime voice via RealtimeVoiceChat, connect/disconnect,
 * transcript persistence, disconnect on unmount. Toasts routed through v2Toast.
 *
 * Status dots: v1 used raw palette colors (yellow/green/blue-400) to encode
 * connection state. Mapped to semantic tokens — connected/listening states use
 * `primary`, transitional (connecting/thinking) use `muted-foreground`, and
 * speaking uses `primary`. Pure restyle; the state machine is unchanged.
 */
interface Transcript {
  role: "user" | "assistant";
  text: string;
  timestamp: Date;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface V2VoiceInterfaceProps {
  conversationId?: string;
  existingMessages?: Message[];
  selectedKbId?: string | null;
  onSaveMessage?: (role: "user" | "assistant", content: string) => Promise<void>;
  onPrepareContext?: () => Promise<{ kbContext: string; memoryContext: string }>;
  onTranscript?: (text: string, role: "user" | "assistant") => void;
  onBackToTextChat?: () => void;
}

const formatTimestamp = (date: Date) => {
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
};

const assistantMarkdownClass =
  "text-foreground text-sm sm:text-base [overflow-wrap:anywhere] [&_p]:mb-3 [&_p:last-child]:mb-0 [&_h1]:text-xl [&_h1]:font-bold [&_h1]:mt-4 [&_h1]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-2 [&_ul]:my-2 [&_ul]:ml-5 [&_ul]:list-disc [&_ol]:my-2 [&_ol]:ml-5 [&_ol]:list-decimal [&_li]:leading-6 [&_strong]:font-semibold [&_a]:text-primary [&_a]:underline [&_a]:break-all [&_code]:bg-muted/60 [&_code]:px-1 [&_code]:rounded [&_code]:text-sm";

export const V2VoiceInterface = ({
  conversationId,
  existingMessages = [],
  selectedKbId,
  onSaveMessage,
  onPrepareContext,
  onTranscript,
  onBackToTextChat,
}: V2VoiceInterfaceProps) => {
  const { user } = useAuth();
  const { data: profile } = useUserProfile();
  const [connectionState, setConnectionState] = useState<
    "connecting" | "connected" | "disconnected" | "listening" | "speaking" | "thinking"
  >("disconnected");
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [currentUserTranscript, setCurrentUserTranscript] = useState("");
  const [currentAssistantTranscript, setCurrentAssistantTranscript] = useState("");
  const chatRef = useRef<RealtimeVoiceChat | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const initialMessageIdsRef = useRef<Set<string>>(new Set());
  const hasSnapshotRef = useRef(false);
  const [assistantChunks, setAssistantChunks] = useState<string[]>([]);
  const hasShownConnectedToastRef = useRef(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcripts, currentUserTranscript, currentAssistantTranscript]);

  const handleStateChange = (state: typeof connectionState) => {
    setConnectionState(state);

    if (state === "connected" && !hasShownConnectedToastRef.current) {
      hasShownConnectedToastRef.current = true;
      v2Toast.success({
        title: "Voice chat connected",
        description: "Start speaking to begin the conversation",
      });
    }

    if (state === "disconnected") {
      hasShownConnectedToastRef.current = false;
    }
  };

  const handleTranscript = async (text: string, role: "user" | "assistant") => {
    if (role === "user") {
      setCurrentUserTranscript((prev) => prev + text);
    } else {
      setCurrentAssistantTranscript((prev) => prev + text);
      setAssistantChunks((prev) => [...prev, text]);
    }

    onTranscript?.(text, role);
  };

  const handleError = (error: string) => {
    console.error("Voice chat error:", error);
    v2Toast.error({
      title: "Voice chat error",
      description: error,
    });
  };

  const startConversation = async () => {
    try {
      initialMessageIdsRef.current = new Set(existingMessages.map((m) => m.id));
      hasSnapshotRef.current = true;

      const context = onPrepareContext ? await onPrepareContext() : { kbContext: "", memoryContext: "" };

      chatRef.current = new RealtimeVoiceChat(handleStateChange, handleTranscript, handleError);
      await chatRef.current.connect(existingMessages, context.kbContext, context.memoryContext);
    } catch (error) {
      console.error("Error starting conversation:", error);
      v2Toast.error({
        title: "Connection failed",
        description: error instanceof Error ? error.message : "Failed to start voice chat",
      });
      setConnectionState("disconnected");
    }
  };

  const endConversation = () => {
    if (currentUserTranscript) {
      setTranscripts((prev) => [...prev, { role: "user", text: currentUserTranscript, timestamp: new Date() }]);
      setCurrentUserTranscript("");
    }
    if (currentAssistantTranscript) {
      setTranscripts((prev) => [...prev, { role: "assistant", text: currentAssistantTranscript, timestamp: new Date() }]);
      setCurrentAssistantTranscript("");
      setAssistantChunks([]);
    }

    chatRef.current?.disconnect();
    setConnectionState("disconnected");
  };

  useEffect(() => {
    if (connectionState === "thinking" && currentUserTranscript) {
      const transcript = currentUserTranscript;
      setTranscripts((prev) => [...prev, { role: "user", text: transcript, timestamp: new Date() }]);
      setCurrentUserTranscript("");

      if (onSaveMessage) {
        onSaveMessage("user", transcript);
      }
    }

    if (connectionState === "connected" && currentAssistantTranscript) {
      const transcript = currentAssistantTranscript;
      setTranscripts((prev) => [...prev, { role: "assistant", text: transcript, timestamp: new Date() }]);
      setCurrentAssistantTranscript("");
      setAssistantChunks([]);

      if (onSaveMessage) {
        onSaveMessage("assistant", transcript);
      }
    }
  }, [connectionState, currentUserTranscript, currentAssistantTranscript, onSaveMessage]);

  // Unmount cleanup: disconnect realtime session (releases mic + audio tracks).
  useEffect(() => {
    return () => {
      chatRef.current?.disconnect();
    };
  }, []);

  const isActive = connectionState !== "disconnected";

  const getStatusLabel = () => {
    switch (connectionState) {
      case "connecting":
        return "Connecting...";
      case "connected":
        return "Ready";
      case "listening":
        return "Listening...";
      case "thinking":
        return "Thinking...";
      case "speaking":
        return "Speaking...";
      case "disconnected":
        return "";
    }
  };

  const getStatusDotColor = () => {
    switch (connectionState) {
      case "connecting":
        return "bg-muted-foreground";
      case "connected":
        return "bg-primary";
      case "listening":
        return "bg-primary";
      case "thinking":
        return "bg-muted-foreground";
      case "speaking":
        return "bg-primary";
      case "disconnected":
        return "bg-muted-foreground";
    }
  };

  const renderTranscriptBubble = (
    role: "user" | "assistant",
    text: string,
    timestamp?: Date,
    isLive?: boolean,
  ) => (
    <div className={`group flex flex-col px-4 py-3 sm:px-6 sm:py-4 ${role === "user" ? "items-end" : "items-start"}`}>
      {timestamp && (
        <span className="mb-1 px-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-60">
          {formatTimestamp(timestamp)}
        </span>
      )}

      <div className={`flex gap-0 sm:gap-3 ${role === "user" ? "flex-row-reverse" : "flex-row"}`}>
        {role === "user" ? (
          <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
            {profile?.avatar_url && <AvatarImage src={profile.avatar_url} alt="You" />}
            <AvatarFallback className="bg-primary text-primary-foreground">
              {profile?.display_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "U"}
            </AvatarFallback>
          </Avatar>
        ) : (
          <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
            <AvatarFallback className="bg-muted">R</AvatarFallback>
          </Avatar>
        )}

        <div className="flex max-w-[90%] flex-col gap-1 sm:max-w-[80%]">
          <div className={`w-fit rounded-2xl px-4 py-3 ${role === "user" ? "bg-primary/10" : "bg-muted/50"}`}>
            {role === "assistant" ? (
              <div className={assistantMarkdownClass}>
                <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{text}</ReactMarkdown>
              </div>
            ) : (
              <p className="m-0 whitespace-pre-wrap text-sm leading-6 text-foreground [overflow-wrap:anywhere] sm:text-base sm:leading-7">
                {text}
              </p>
            )}
            {isLive && (
              <div className="flex items-center gap-1.5 pt-2">
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "0ms" }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "150ms" }} />
                <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "300ms" }} />
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {role === "user" ? "Speaking..." : "Responding..."}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-1 flex-col overflow-y-auto" ref={scrollRef}>
        <div className="mx-auto mt-auto w-full max-w-4xl py-4">
          {existingMessages
            .filter((msg) => !hasSnapshotRef.current || initialMessageIdsRef.current.has(msg.id))
            .map((msg) => (
              <div key={msg.id}>{renderTranscriptBubble(msg.role, msg.content, new Date(msg.created_at))}</div>
            ))}

          {transcripts.map((transcript, index) => (
            <div key={`voice-${index}`}>{renderTranscriptBubble(transcript.role, transcript.text, transcript.timestamp)}</div>
          ))}

          {currentUserTranscript && renderTranscriptBubble("user", currentUserTranscript, new Date(), true)}
          {currentAssistantTranscript && (
            <div className="group flex flex-col items-start px-4 py-3 sm:px-6 sm:py-4">
              <span className="mb-1 px-1 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-60">
                {formatTimestamp(new Date())}
              </span>
              <div className="flex flex-row gap-0 sm:gap-3">
                <Avatar className="hidden h-9 w-9 flex-shrink-0 sm:flex">
                  <AvatarFallback className="bg-muted">R</AvatarFallback>
                </Avatar>
                <div className="flex max-w-[90%] flex-col gap-1 sm:max-w-[80%]">
                  <div className="w-fit rounded-2xl bg-muted/50 px-4 py-3">
                    <div className={assistantMarkdownClass}>
                      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]}>{assistantChunks.join("")}</ReactMarkdown>
                    </div>
                    <div className="flex items-center gap-1.5 pt-2">
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "0ms" }} />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "150ms" }} />
                      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted-foreground/40" style={{ animationDelay: "300ms" }} />
                      <span className="ml-1.5 text-xs text-muted-foreground">Responding...</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {existingMessages.length === 0 &&
            transcripts.length === 0 &&
            !currentUserTranscript &&
            !currentAssistantTranscript && (
              <div className="flex flex-col items-center justify-center px-4 py-16 text-center sm:py-24">
                <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-muted/50">
                  <Mic className="h-7 w-7 text-muted-foreground/50" />
                </div>
                <p className="font-medium text-muted-foreground">Voice Conversation</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground/70">
                  {isActive
                    ? "Start speaking — your conversation will appear here"
                    : "Start a voice chat to talk with Revven in real time"}
                </p>
              </div>
            )}
        </div>
      </div>

      <div className="bg-background p-4">
        <div className="mx-auto max-w-4xl">
          <div className="overflow-hidden rounded-md bg-muted/50">
            <div className="flex items-center justify-between px-3 py-3 sm:px-4">
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={onBackToTextChat} className="gap-1 text-foreground/70" data-testid="button-back-to-text">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Text</span>
                </Button>

                {isActive && (
                  <div className="flex items-center gap-2 px-2" data-testid="status-voice-connection">
                    <span
                      className={`h-2 w-2 rounded-full ${getStatusDotColor()} ${
                        connectionState === "listening" || connectionState === "connecting" ? "animate-pulse" : ""
                      }`}
                    />
                    <span className="text-xs font-medium text-muted-foreground">{getStatusLabel()}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                {connectionState === "disconnected" ? (
                  <Button onClick={startConversation} size="sm" data-testid="button-start-voice">
                    <Phone className="mr-1.5 h-3.5 w-3.5" />
                    Start Voice
                  </Button>
                ) : connectionState === "connecting" ? (
                  <Button size="sm" disabled data-testid="button-connecting-voice">
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Connecting
                  </Button>
                ) : (
                  <Button onClick={endConversation} size="sm" variant="destructive" data-testid="button-end-voice">
                    <PhoneOff className="mr-1.5 h-3.5 w-3.5" />
                    End
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
