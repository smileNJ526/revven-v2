import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { RealtimeVoiceChat } from '@/utils/RealtimeAudio';
import { Mic, MicOff, Loader2 } from 'lucide-react';

interface ToolVoiceInterfaceProps {
  systemPrompt: string;
  onTranscript?: (text: string, role: 'user' | 'assistant', isDone?: boolean) => void;
}

export const ToolVoiceInterface = ({ systemPrompt, onTranscript }: ToolVoiceInterfaceProps) => {
  const [connectionState, setConnectionState] = useState<'connecting' | 'connected' | 'disconnected' | 'listening' | 'speaking' | 'thinking'>('disconnected');
  const [isConnecting, setIsConnecting] = useState(false);
  const chatRef = useRef<RealtimeVoiceChat | null>(null);

  const handleStateChange = (state: 'connecting' | 'connected' | 'disconnected' | 'listening' | 'speaking' | 'thinking') => {
    console.log('Voice state:', state);
    setConnectionState(state);
  };

  const handleTranscript = (text: string, role: 'user' | 'assistant', isDone?: boolean) => {
    console.log('Transcript:', role, text, isDone ? '(complete)' : '(delta)');
    if (onTranscript) {
      onTranscript(text, role, isDone);
    }
  };

  const handleError = (error: string) => {
    console.error('Voice error:', error);
    toast.error(error);
    setConnectionState('disconnected');
  };

  const startConversation = async () => {
    setIsConnecting(true);
    setConnectionState('connecting');
    
    try {
      chatRef.current = new RealtimeVoiceChat(
        handleStateChange,
        handleTranscript,
        handleError
      );
      
      await chatRef.current.connect([], '', '', systemPrompt);
      toast.success('Voice mode activated');
    } catch (error) {
      console.error('Error starting conversation:', error);
      handleError(error instanceof Error ? error.message : 'Failed to start voice mode');
    } finally {
      setIsConnecting(false);
    }
  };

  const endConversation = () => {
    chatRef.current?.disconnect();
    setConnectionState('disconnected');
    toast.success('Voice mode ended');
  };

  useEffect(() => {
    return () => {
      chatRef.current?.disconnect();
    };
  }, []);

  const isConnected = connectionState !== 'disconnected';
  const isSpeaking = connectionState === 'speaking';

  return (
    <div className="flex items-center gap-4">
      {!isConnected ? (
        <Button 
          onClick={startConversation}
          disabled={isConnecting}
          className="gap-2"
          variant="outline"
        >
          {isConnecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Connecting...
            </>
          ) : (
            <>
              <Mic className="h-4 w-4" />
              Start Voice Mode
            </>
          )}
        </Button>
      ) : (
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <div className={`w-2 h-2 rounded-full ${
              connectionState === 'speaking' ? 'bg-green-500 animate-pulse' : 
              connectionState === 'thinking' ? 'bg-yellow-500 animate-pulse' :
              'bg-blue-500'
            }`} />
            {connectionState === 'speaking' ? 'Speaking...' : 
             connectionState === 'thinking' ? 'Thinking...' : 
             connectionState === 'listening' ? 'Listening...' : 
             connectionState === 'connecting' ? 'Connecting...' : 
             'Connected'}
          </div>
          <Button 
            onClick={endConversation}
            variant="destructive"
            size="sm"
            className="gap-2"
          >
            <MicOff className="h-4 w-4" />
            End Voice
          </Button>
        </div>
      )}
    </div>
  );
};