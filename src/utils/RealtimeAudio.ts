import { supabase } from "@/integrations/supabase/client";

interface Message {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  created_at?: string;
}


export class AudioRecorder {
  private stream: MediaStream | null = null;
  private audioContext: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;

  constructor(private onAudioData: (audioData: Float32Array) => void) {}

  async start() {
    try {
      console.log("Starting audio recording...");
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          sampleRate: 24000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
      
      this.audioContext = new AudioContext({
        sampleRate: 24000,
      });
      
      this.source = this.audioContext.createMediaStreamSource(this.stream);
      this.processor = this.audioContext.createScriptProcessor(4096, 1, 1);
      
      this.processor.onaudioprocess = (e) => {
        const inputData = e.inputBuffer.getChannelData(0);
        this.onAudioData(new Float32Array(inputData));
      };
      
      this.source.connect(this.processor);
      this.processor.connect(this.audioContext.destination);
      
      console.log("Audio recording started successfully");
    } catch (error) {
      console.error('Error accessing microphone:', error);
      throw error;
    }
  }

  stop() {
    console.log("Stopping audio recording...");
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
  }
}

export const encodeAudioForAPI = (float32Array: Float32Array): string => {
  const int16Array = new Int16Array(float32Array.length);
  for (let i = 0; i < float32Array.length; i++) {
    const s = Math.max(-1, Math.min(1, float32Array[i]));
    int16Array[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
  }
  
  const uint8Array = new Uint8Array(int16Array.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  
  for (let i = 0; i < uint8Array.length; i += chunkSize) {
    const chunk = uint8Array.subarray(i, Math.min(i + chunkSize, uint8Array.length));
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  
  return btoa(binary);
};

const createWavFromPCM = (pcmData: Uint8Array): Uint8Array => {
  const int16Data = new Int16Array(pcmData.length / 2);
  for (let i = 0; i < pcmData.length; i += 2) {
    int16Data[i / 2] = (pcmData[i + 1] << 8) | pcmData[i];
  }
  
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);
  
  const writeString = (view: DataView, offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };

  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + int16Data.byteLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, int16Data.byteLength, true);

  const wavArray = new Uint8Array(wavHeader.byteLength + int16Data.byteLength);
  wavArray.set(new Uint8Array(wavHeader), 0);
  wavArray.set(new Uint8Array(int16Data.buffer), wavHeader.byteLength);
  
  return wavArray;
};

class AudioQueue {
  private queue: Uint8Array[] = [];
  private isPlaying = false;
  private audioContext: AudioContext;

  constructor(audioContext: AudioContext) {
    this.audioContext = audioContext;
  }

  async addToQueue(audioData: Uint8Array) {
    this.queue.push(audioData);
    if (!this.isPlaying) {
      await this.playNext();
    }
  }

  private async playNext() {
    if (this.queue.length === 0) {
      this.isPlaying = false;
      return;
    }

    this.isPlaying = true;
    const audioData = this.queue.shift()!;

    try {
      const wavData = createWavFromPCM(audioData);
      const arrayBuffer = wavData.buffer.slice(0) as ArrayBuffer;
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      const source = this.audioContext.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(this.audioContext.destination);
      
      source.onended = () => this.playNext();
      source.start(0);
    } catch (error) {
      console.error('Error playing audio:', error);
      this.playNext();
    }
  }

  clear() {
    this.queue = [];
    this.isPlaying = false;
  }
}

let audioQueueInstance: AudioQueue | null = null;

const playAudioData = async (audioContext: AudioContext, audioData: Uint8Array) => {
  if (!audioQueueInstance) {
    audioQueueInstance = new AudioQueue(audioContext);
  }
  await audioQueueInstance.addToQueue(audioData);
};

const getReadableOpenAIError = async (response: Response) => {
  const rawError = await response.text();

  try {
    const parsed = JSON.parse(rawError);
    const message = parsed?.error?.message || (typeof parsed?.error === 'string' ? parsed.error : '') || parsed?.message || '';
    const code = parsed?.error?.code || parsed?.code || '';

    if (response.status === 429 && (code === 'insufficient_quota' || message.toLowerCase().includes('quota'))) {
      return 'Voice mode is temporarily unavailable because the configured OpenAI API account has exhausted its quota or billing limit. This is not a Revven PRO membership limit — update the OpenAI billing/credits or API key.';
    }

    return message ? `OpenAI connection failed: ${response.status} - ${message}` : `OpenAI connection failed: ${response.status}`;
  } catch {
    if (response.status === 429 && rawError.toLowerCase().includes('quota')) {
      return 'Voice mode is temporarily unavailable because the configured OpenAI API account has exhausted its quota or billing limit. This is not a Revven PRO membership limit — update the OpenAI billing/credits or API key.';
    }

    return `OpenAI connection failed: ${response.status}${rawError ? ` - ${rawError}` : ''}`;
  }
};

export class RealtimeVoiceChat {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private audioEl: HTMLAudioElement;
  private onStateChange: (state: 'connecting' | 'connected' | 'disconnected' | 'listening' | 'speaking' | 'thinking') => void;
  private onTranscript: (text: string, role: 'user' | 'assistant', isDone?: boolean) => void;
  private onError: (error: string) => void;
  private conversationHistory: Message[] = [];
  private kbContext: string = '';
  private memoryContext: string = '';
  private customInstructions: string = '';

  constructor(
    onStateChange: (state: 'connecting' | 'connected' | 'disconnected' | 'listening' | 'speaking' | 'thinking') => void,
    onTranscript: (text: string, role: 'user' | 'assistant', isDone?: boolean) => void,
    onError: (error: string) => void
  ) {
    this.onStateChange = onStateChange;
    this.onTranscript = onTranscript;
    this.onError = onError;
    this.audioEl = document.createElement("audio");
    this.audioEl.autoplay = true;
  }

  async connect(conversationHistory: Message[] = [], kbContext: string = '', memoryContext: string = '', instructions?: string) {
    this.conversationHistory = conversationHistory;
    this.kbContext = kbContext;
    this.memoryContext = memoryContext;
    this.customInstructions = instructions || '';
    
    try {
      console.log("Connecting to voice chat...");
      this.onStateChange('connecting');

      console.log("Checking signed-in session...");
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session?.access_token) {
        throw new Error("You need to be signed in to use voice chat. Please sign in and try again.");
      }

      // Create peer connection
      this.pc = new RTCPeerConnection();

      // Set up remote audio playback
      this.pc.ontrack = (e) => {
        console.log("Received audio track");
        this.audioEl.srcObject = e.streams[0];
      };

      // Add local audio track for microphone
      console.log("Getting microphone access...");
      const ms = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.pc.addTrack(ms.getTracks()[0]);

      // Set up data channel for events
      this.dc = this.pc.createDataChannel("oai-events");
      
      this.dc.addEventListener("open", () => {
        console.log("Data channel opened");
        this.onStateChange('connected');
      });

      this.dc.addEventListener("message", (e) => {
        try {
          const event = JSON.parse(e.data);
          console.log("Received event:", event.type);
          this.handleEvent(event);
        } catch (error) {
          console.error("Error parsing event:", error);
        }
      });

      this.dc.addEventListener("close", () => {
        console.log("Data channel closed");
        this.onStateChange('disconnected');
      });

      this.dc.addEventListener("error", (error) => {
        console.error("Data channel error:", error);
        this.onError("Data channel error");
      });

      // Create and set local description
      console.log("Creating offer...");
      const offer = await this.pc.createOffer();
      await this.pc.setLocalDescription(offer);

      // Create the Realtime session through our Edge Function instead of
      // posting directly to OpenAI from the browser. This avoids preview/browser
      // fetch proxy failures and keeps the standard OpenAI API key server-side.
      console.log("Connecting to OpenAI through Edge Function...");
      const { data: sdpData, error: sdpError } = await supabase.functions.invoke('get-realtime-token', {
        body: { instructions, sdp: offer.sdp ?? "" },
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
        },
      });

      if (sdpError) {
        throw new Error(sdpError.message || 'Failed to connect to realtime voice');
      }

      if (!sdpData?.sdp) {
        throw new Error("No SDP answer in response");
      }

      const answer = {
        type: "answer" as RTCSdpType,
        sdp: sdpData.sdp,
      };
      
      await this.pc.setRemoteDescription(answer);
      console.log("WebRTC connection established");

    } catch (error) {
      console.error("Error connecting:", error);
      this.onError(error instanceof Error ? error.message : 'Failed to connect');
      this.onStateChange('disconnected');
      throw error;
    }
  }

  private handleEvent(event: any) {
    switch (event.type) {
      case 'session.created':
        console.log("Session created, sending configuration");
        if (this.dc && this.dc.readyState === 'open') {
          let systemInstructions = this.customInstructions || 'You are Revven, a helpful AI assistant. Be conversational and concise in voice responses.';
          
          if (this.memoryContext) {
            systemInstructions += `\n\nRelevant memories from past conversations:\n${this.memoryContext}`;
          }
          if (this.kbContext) {
            systemInstructions += `\n\nRelevant knowledge base context:\n${this.kbContext}`;
          }
          if (this.conversationHistory.length > 0) {
            const historyText = this.conversationHistory
              .slice(-20)
              .map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
              .join('\n');
            systemInstructions += `\n\nPrevious conversation history (continue from where we left off):\n${historyText}`;
          }

          this.dc.send(JSON.stringify({
            type: 'session.update',
            session: {
              type: 'realtime',
              instructions: systemInstructions,
              audio: {
                input: {
                  format: { type: 'audio/pcm', rate: 24000 },
                  transcription: { model: 'whisper-1' },
                  turn_detection: {
                    type: 'server_vad',
                    threshold: 0.5,
                    prefix_padding_ms: 300,
                    silence_duration_ms: 1000,
                    idle_timeout_ms: null,
                  },
                },
                output: {
                  format: { type: 'audio/pcm', rate: 24000 },
                  voice: 'alloy',
                },
              },
            }
          }));
        }
        break;

      case 'input_audio_buffer.speech_started':
        console.log("User started speaking");
        this.onStateChange('listening');
        break;

      case 'input_audio_buffer.speech_stopped':
        console.log("User stopped speaking");
        this.onStateChange('thinking');
        break;

      case 'response.created':
        console.log("AI response started");
        this.onStateChange('thinking');
        break;

      case 'response.audio.delta':
      case 'response.output_audio.delta':
        this.onStateChange('speaking');
        break;

      case 'response.audio_transcript.delta':
      case 'response.output_audio_transcript.delta':
        if (event.delta) {
          this.onTranscript(event.delta, 'assistant');
        }
        break;

      case 'response.audio_transcript.done':
      case 'response.output_audio_transcript.done':
        console.log("AI transcript complete:", event.transcript);
        break;

      case 'response.audio.done':
      case 'response.output_audio.done':
        console.log("AI finished speaking");
        this.onStateChange('connected');
        break;

      case 'conversation.item.input_audio_transcription.completed':
        console.log("User transcript complete:", event.transcript);
        if (event.transcript) {
          this.onTranscript(event.transcript, 'user', true);
        }
        break;

      case 'error':
        console.error("OpenAI error:", event);
        this.onError(event.error?.message || 'Unknown error occurred');
        break;
    }
  }

  sendText(text: string) {
    if (!this.dc || this.dc.readyState !== 'open') {
      throw new Error('Not connected');
    }

    console.log("Sending text message:", text);
    
    const event = {
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [
          {
            type: 'input_text',
            text
          }
        ]
      }
    };

    this.dc.send(JSON.stringify(event));
    this.dc.send(JSON.stringify({ type: 'response.create' }));
  }

  disconnect() {
    console.log("Disconnecting voice chat...");
    
    if (this.dc) {
      this.dc.close();
      this.dc = null;
    }
    
    if (this.pc) {
      this.pc.close();
      this.pc = null;
    }
    
    this.audioEl.srcObject = null;
    this.onStateChange('disconnected');
  }
}
